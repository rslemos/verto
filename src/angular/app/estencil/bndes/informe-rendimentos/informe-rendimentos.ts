import { inject } from "@angular/core";
import type { Type } from "@angular/core";
import { Database } from "../../../database";
import type { Queryable } from "../../../database";
import type { CampoDoInforme } from "../../../informe-rendimentos-irpf/campo";
import type { Texto } from "../../../pdf/pdf";
import { decimal } from "../../../util/dinheiro";
import { mapeia } from "../../../util/objeto";
import { gravaArquivo } from "../../arquivo";
import { inedito } from "../../arquivo";
import { abaixoDoRotulo } from "../../caixa";
import type { Caixa } from "../../caixa";
import { fracaoDeRotulos } from "../../caixa";
import { porLinha } from "../../caixa";
import { recorta } from "../../caixa";
import type { Rotulo } from "../../caixa";
import { semRotulo } from "../../caixa";
import type { Documento } from "../../documento";
import type { Badge } from "../../estencil";
import type { DadosExtraidos } from "../../estencil";
import type { Estencil } from "../../estencil";
import type { Formulario } from "../../estencil";
import type { Impedimento } from "../../estencil";
import type { Nome } from "../../estencil";
import { resumo } from "../../resumo";
import type { Resumo } from "../../resumo";
import { leValor } from "../leitura";
import type { Item } from "./modelo";
import type { Modelo } from "./modelo";

// O informe de rendimentos do BNDES, em qualquer leiaute da Receita: o que todo leiaute tem em comum. Cada leiaute tem
// o seu estêncil, com os itens do quadro 4 e os modelos dele.

/** O cabeçalho do informe, como lido: cada texto inteiro, com o rótulo junto do ano. */
export interface Cabecalho {
  /** "Exercício de 2027" */
  readonly exercicio: Texto | undefined;
  /** "Ano-Calendário de 2026" */
  readonly anoCalendario: Texto | undefined;
}

/** Quadro 1: a fonte pagadora. */
export interface FontePagadora {
  readonly cnpj: Texto | undefined;
  readonly nome: Texto | undefined;
}

/** Quadro 2: a pessoa física beneficiária dos rendimentos. */
export interface Beneficiario {
  readonly cpf: Texto | undefined;
  readonly nome: Texto | undefined;
  readonly natureza: Texto | undefined;
}

/** Quadro 3: rendimentos tributáveis, deduções e imposto retido na fonte. */
export interface Tributaveis {
  readonly totalDosRendimentos: Texto | undefined;
  readonly previdenciaOficial: Texto | undefined;
  readonly previdenciaComplementar: Texto | undefined;
  readonly pensaoAlimenticia: Texto | undefined;
  readonly impostoRetido: Texto | undefined;
}

/** Quadro 4: rendimentos isentos e não tributáveis. Os itens `K` mudam com o leiaute; o item "Outros" fica. */
export type Isentos<K extends string> = { readonly [C in K]: Texto | undefined } & {
  /** A descrição do item "Outros" dada pela fonte pagadora, sem o rótulo: "Aux. Creche". */
  readonly descricaoDosOutros: Texto | undefined;
  readonly outros: Texto | undefined;
};

/** Quadro 5: rendimentos sujeitos à tributação exclusiva. */
export interface Exclusivos {
  readonly decimoTerceiro: Texto | undefined;
  readonly impostoRetidoSobreODecimoTerceiro: Texto | undefined;
  readonly outros: Texto | undefined;
}

/** Quadro 6: um processo de rendimentos recebidos acumuladamente. */
export interface Processo {
  /** "6.1 Número do processo: " e o número, como escrito. */
  readonly numero: Texto;
  readonly meses: Texto | undefined;
  /** "Natureza do rendimento: " e a natureza, como escrita. */
  readonly natureza: Texto | undefined;
  readonly totalTributavel: Texto | undefined;
  readonly exclusao: Texto | undefined;
  readonly previdenciaOficial: Texto | undefined;
  readonly pensaoAlimenticia: Texto | undefined;
  readonly impostoRetido: Texto | undefined;
  readonly isentosMolestiaGrave: Texto | undefined;
}

/** Quadro 8: o responsável pelas informações. */
export interface Responsavel {
  readonly nome: Texto | undefined;
  readonly data: Texto | undefined;
}

/** O informe de rendimentos como lido: cada valor com o texto e onde ele está no PDF. `K`: os itens do quadro 4. */
export interface Fisico<K extends string> {
  readonly cabecalho: Cabecalho;
  readonly fontePagadora: FontePagadora;
  readonly beneficiario: Beneficiario;
  readonly tributaveis: Tributaveis;
  readonly isentos: Isentos<K>;
  readonly exclusivos: Exclusivos;
  readonly processos: readonly Processo[];
  /** Quadro 7: texto livre, uma linha por item. */
  readonly informacoesComplementares: readonly Texto[];
  readonly responsavel: Responsavel;
}

/** O extraído de um informe: `I` é o id do estêncil; `K`, os itens do quadro 4 do leiaute. */
export interface DadosExtraidosInformeRendimentos<I extends string, K extends string> extends DadosExtraidos {
  readonly estencilId: I;
  readonly resumo: Resumo<Fisico<K>>;
  readonly fisico: Fisico<K>;
}

function valor<K extends string>(modelo: Modelo<K>, { topo, base }: Item): Caixa {
  return [modelo.valorX[0], topo, modelo.valorX[1], base];
}

function rotulosDosItens<K extends string>(modelo: Modelo<K>, itens: { readonly [campo: string]: Item }): Rotulo[] {
  const [x0, x1] = modelo.rotuloX;
  return Object.values(itens).flatMap(({ rotulo, topo, base }) =>
    rotulo === undefined ? [] : [{ texto: rotulo, caixa: [x0, topo, x1, base] }]);
}

/** Os textos fixos do modelo: os títulos e os rótulos dos campos. */
function rotulos<K extends string>(modelo: Modelo<K>): Rotulo[] {
  return [
    ...modelo.titulos,
    ...Object.values(modelo.fontePagadora),
    ...Object.values(modelo.beneficiario),
    ...rotulosDosItens(modelo, modelo.tributaveis),
    ...rotulosDosItens(modelo, modelo.isentos),
    ...rotulosDosItens(modelo, modelo.exclusivos),
  ];
}

// o quadro 6 tem um bloco por processo, e a quantidade varia: as caixas de cada bloco são medidas a partir da linha
// do número do processo
const PROCESSO = /^6\.\d+ Número do processo:/;
// o modelo SAP imprime o bloco mesmo sem processo, com "(especificar)" no lugar do número e os valores zerados: esse
// bloco não é processo
const SEM_PROCESSO = /^6\.\d+ Número do processo: \(especificar\)$/;

function processos<K extends string>(modelo: Modelo<K>, textos: readonly Texto[]): Processo[] {
  return textos
    .filter(t => PROCESSO.test(t.texto) && !SEM_PROCESSO.test(t.texto))
    .sort((a, b) => a.pagina - b.pagina || a.y - b.y)
    .map(numero => ({
      numero,
      ...mapeia(modelo.processo, ([x0, topo, x1, base]) =>
        semRotulo(textos.filter(t => t.pagina === numero.pagina), [x0, numero.y + topo, x1, numero.y + base])),
    }));
}

// os quadros 7 e 8 vêm depois do quadro 6, e por isso não têm lugar fixo: cada um é medido a partir do seu título
const COMPLEMENTARES = "7. INFORMAÇÕES COMPLEMENTARES";
const RESPONSAVEL = "8. RESPONSÁVEL PELAS INFORMAÇÕES";

/** Os textos de uma página abaixo de um título: até o fim da página, ou até o próximo título nela. */
function abaixoDoTitulo(textos: readonly Texto[], titulo: Texto, proximo: Texto | undefined): Texto[] {
  const fim = proximo?.pagina === titulo.pagina ? proximo.y : Infinity;
  return textos.filter(t => t.pagina === titulo.pagina && t.y > titulo.y && t.y < fim);
}

function responsavel<K extends string>(
  modelo: Modelo<K>, textos: readonly Texto[], titulo: Texto | undefined,
): Responsavel {
  const daPagina = textos.filter(t => t.pagina === titulo?.pagina);
  return mapeia(modelo.responsavel, ({ texto, caixa: [x0, topo, x1, base] }) => titulo === undefined
    ? undefined
    : abaixoDoRotulo(daPagina, { texto, caixa: [x0, titulo.y + topo, x1, titulo.y + base] }));
}

// a descrição do item 9 do quadro 4 pode vir junto do rótulo, e entre colchetes: "9. Outros: [Aux. Creche]"
const ANTES_DA_DESCRICAO = /^(9\. Outros:\s*)?\[?/;
const DEPOIS_DA_DESCRICAO = /\]?$/;

/** Só a descrição dada pela fonte pagadora, sem o rótulo e sem os colchetes. */
function descricaoDosOutros(texto: Texto | undefined): Texto | undefined {
  if (texto === undefined) return undefined;
  const inicio = texto.texto.match(ANTES_DA_DESCRICAO)?.[0].length ?? 0;
  const fim = texto.texto.length - (texto.texto.match(DEPOIS_DA_DESCRICAO)?.[0].length ?? 0);
  return inicio < fim ? recorta(texto, inicio, fim) : undefined;
}

/** O físico lido no lugar dos campos do modelo: `primeira` são os textos da página 1, e `todos` os do PDF todo. */
function extrai<K extends string>(modelo: Modelo<K>, primeira: readonly Texto[], todos: readonly Texto[]): Fisico<K> {
  const { outros } = modelo.isentos;
  const [x0, x1] = modelo.descricaoDosOutrosX;
  const complementares = todos.find(t => t.texto === COMPLEMENTARES);
  const doResponsavel = todos.find(t => t.texto === RESPONSAVEL);
  return {
    cabecalho: mapeia(modelo.cabecalho, caixa => semRotulo(primeira, caixa)),
    fontePagadora: mapeia(modelo.fontePagadora, rotulo => abaixoDoRotulo(primeira, rotulo)),
    beneficiario: mapeia(modelo.beneficiario, rotulo => abaixoDoRotulo(primeira, rotulo)),
    tributaveis: mapeia(modelo.tributaveis, item => semRotulo(primeira, valor(modelo, item))),
    isentos: {
      ...mapeia(modelo.isentos, item => semRotulo(primeira, valor(modelo, item))),
      descricaoDosOutros: descricaoDosOutros(semRotulo(primeira, [x0, outros.topo, x1, outros.base])),
    },
    exclusivos: mapeia(modelo.exclusivos, item => semRotulo(primeira, valor(modelo, item))),
    processos: processos(modelo, todos),
    informacoesComplementares:
      complementares === undefined ? [] : porLinha(abaixoDoTitulo(todos, complementares, doResponsavel)),
    responsavel: responsavel(modelo, todos, doResponsavel),
  };
}

// abaixo disso, coincidência: um PDF qualquer com "CPF" no lugar certo não é informe de rendimentos
const CONFIANCA_MINIMA = 0.5;

/** Informações extras dadas pelo usuário sobre o informe: nenhuma. */
export type ComplementoInformeRendimentosBndes = Readonly<Record<never, never>>;

/**
 * O estêncil de um leiaute do informe. A leitura e a gravação são as mesmas em todo leiaute; muda o que o leiaute
 * diz: os modelos, a tabela do extraído e o número de cada campo.
 */
export abstract class EstencilInformeRendimentos<I extends string, K extends string>
  implements Estencil<DadosExtraidosInformeRendimentos<I, K>, ComplementoInformeRendimentosBndes> {
  abstract readonly id: I;
  abstract readonly badge: Badge;
  readonly nome: Nome = { singular: "informe de rendimentos do BNDES", plural: "informes de rendimentos do BNDES" };
  /** Os modelos do leiaute, do mais novo para o mais antigo. */
  protected abstract readonly modelos: readonly Modelo<K>[];
  /** A tabela do extraído. */
  protected abstract readonly tabela: string;
  private readonly db = inject(Database);

  /** Os itens dos quadros 3 a 5, cada um no campo do informe sem leiaute. */
  protected abstract campos(resumo: Resumo<Fisico<K>>): readonly (readonly [CampoDoInforme, string | null])[];

  abstract formulario(): Promise<
    Type<Formulario<DadosExtraidosInformeRendimentos<I, K>, ComplementoInformeRendimentosBndes>>
  >;

  async tentaExtrair(documento: Documento): Promise<DadosExtraidosInformeRendimentos<I, K> | undefined> {
    const pdf = await documento.comoPdf();
    if (!pdf) return undefined;
    const primeira = await pdf.textos(1);
    const [modelo, confianca] = this.modelos
      .map(modelo => [modelo, fracaoDeRotulos(primeira, rotulos(modelo))] as const)
      .reduce((melhor, outro) => outro[1] > melhor[1] ? outro : melhor);
    if (confianca < CONFIANCA_MINIMA) return undefined;
    const todos = [...primeira];
    for (let pagina = 2; pagina <= pdf.paginas; pagina++) todos.push(...await pdf.textos(pagina));
    const fisico = extrai(modelo, primeira, todos);
    const importado = await documento.jaImportado();
    return { estencilId: this.id, confianca, resumo: resumo(fisico), fisico, ...(importado && { importado }) };
  }

  podeSalvar(extraido: DadosExtraidosInformeRendimentos<I, K>): true | Impedimento {
    return inedito(extraido);
  }

  complementoInicial(): ComplementoInformeRendimentosBndes {
    return {};
  }

  async salva(
    documento: Documento,
    extraido: DadosExtraidosInformeRendimentos<I, K>,
    _complemento: ComplementoInformeRendimentosBndes,
  ): Promise<void> {
    await this.db.transaction(async tx => {
      const id = await gravaArquivo(tx, documento, extraido.estencilId);
      await tx.execute(
        `INSERT INTO ${this.tabela} (arquivo_id, json_extraido) VALUES ($1, $2)`,
        [id, JSON.stringify(extraido)],
      );
      await gravaLiquido(tx, extraido.resumo, this.campos(extraido.resumo));
    });
  }
}

/**
 * Grava o informe líquido: o ano-calendário, o CNPJ da fonte pagadora e os itens dos quadros 3 a 5, cada um no campo
 * do informe sem leiaute. Item não lido não vira registro. O quadro 6 fica só no extraído.
 */
async function gravaLiquido(
  tx: Queryable,
  { cabecalho, fontePagadora }: { readonly cabecalho: Resumo<Cabecalho>; readonly fontePagadora: Resumo<FontePagadora> },
  campos: readonly (readonly [CampoDoInforme, string | null])[],
): Promise<void> {
  const ano = cabecalho.anoCalendario?.match(/^Ano-Calendário de (\d{4})$/)?.[1];
  if (ano === undefined) throw new Error(`Ano-calendário ilegível: ${String(cabecalho.anoCalendario)}`);
  const cnpj = fontePagadora.cnpj;
  if (cnpj === null) throw new Error("Informe sem o CNPJ da fonte pagadora");
  // non-ANSI: RETURNING (SQLite 3.35+, MariaDB 10.5+)
  const [linha] = await tx.query(
    "INSERT INTO informe_rendimentos_irpf (ano_calendario, cnpj) VALUES ($1, $2) RETURNING id",
    [Number(ano), cnpj],
  );
  const id = linha?.["id"];
  if (typeof id !== "number")
    throw new Error(`INSERT em informe_rendimentos_irpf não devolveu id numérico: ${String(id)}`);

  for (const [campo, texto] of campos) {
    if (texto === null) continue;
    await tx.execute(
      "INSERT INTO informe_rendimentos_irpf_campo (informe_id, campo, valor) VALUES ($1, $2, $3)",
      [id, campo, decimal(leValor(texto))],
    );
  }
}
