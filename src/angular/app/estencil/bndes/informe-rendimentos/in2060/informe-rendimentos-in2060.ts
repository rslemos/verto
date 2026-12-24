import { inject } from "@angular/core";
import { Database } from "../../../../database";
import type { Queryable } from "../../../../database";
import type { CampoDoInforme } from "../../../../informe-rendimentos-irpf/campo";
import type { Texto } from "../../../../pdf/pdf";
import { decimal } from "../../../../util/dinheiro";
import { mapeia } from "../../../../util/objeto";
import { gravaArquivo } from "../../../arquivo";
import { inedito } from "../../../arquivo";
import { abaixoDoRotulo } from "../../../caixa";
import type { Caixa } from "../../../caixa";
import { fracaoDeRotulos } from "../../../caixa";
import { porLinha } from "../../../caixa";
import { recorta } from "../../../caixa";
import type { Rotulo } from "../../../caixa";
import { semRotulo } from "../../../caixa";
import type { Documento } from "../../../documento";
import type { DadosExtraidos } from "../../../estencil";
import type { Estencil } from "../../../estencil";
import type { Impedimento } from "../../../estencil";
import { resumo } from "../../../resumo";
import type { Resumo } from "../../../resumo";
import { leValor } from "../../leitura";
import { MODELO_EXCEL } from "./modelo-excel";
import { MODELO_SAP } from "./modelo-sap";
import type { Item } from "./modelo";
import type { Modelo } from "./modelo";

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

/** Quadro 4: rendimentos isentos e não tributáveis. */
export interface Isentos {
  readonly aposentadoria65Anos: Texto | undefined;
  readonly decimoTerceiroDaAposentadoria65Anos: Texto | undefined;
  readonly diariasEAjudasDeCusto: Texto | undefined;
  readonly molestiaGrave: Texto | undefined;
  readonly lucrosEDividendos: Texto | undefined;
  readonly microempresa: Texto | undefined;
  readonly indenizacoes: Texto | undefined;
  readonly jurosDeMora: Texto | undefined;
  /** A descrição do item 9 dada pela fonte pagadora, sem o rótulo: "Aux. Creche". */
  readonly descricaoDosOutros: Texto | undefined;
  readonly outros: Texto | undefined;
}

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

/** O informe de rendimentos como lido: cada valor com o texto e onde ele está no PDF. */
export interface Fisico {
  readonly cabecalho: Cabecalho;
  readonly fontePagadora: FontePagadora;
  readonly beneficiario: Beneficiario;
  readonly tributaveis: Tributaveis;
  readonly isentos: Isentos;
  readonly exclusivos: Exclusivos;
  readonly processos: readonly Processo[];
  /** Quadro 7: texto livre, uma linha por item. */
  readonly informacoesComplementares: readonly Texto[];
  readonly responsavel: Responsavel;
}

export interface DadosExtraidosInformeRendimentosBndesIn2060 extends DadosExtraidos {
  readonly estencilId: "informe-rendimentos-bndes-in2060";
  readonly resumo: Resumo<Fisico>;
  readonly fisico: Fisico;
}

// os modelos, do mais novo para o mais antigo
const MODELOS: readonly Modelo[] = [MODELO_EXCEL, MODELO_SAP];

function valor(modelo: Modelo, { topo, base }: Item): Caixa {
  return [modelo.valorX[0], topo, modelo.valorX[1], base];
}

function rotulosDosItens(modelo: Modelo, itens: { readonly [campo: string]: Item }): Rotulo[] {
  const [x0, x1] = modelo.rotuloX;
  return Object.values(itens).flatMap(({ rotulo, topo, base }) =>
    rotulo === undefined ? [] : [{ texto: rotulo, caixa: [x0, topo, x1, base] }]);
}

/** Os textos fixos do modelo: os títulos e os rótulos dos campos. */
function rotulos(modelo: Modelo): Rotulo[] {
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

function processos(modelo: Modelo, textos: readonly Texto[]): Processo[] {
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

function responsavel(modelo: Modelo, textos: readonly Texto[], titulo: Texto | undefined): Responsavel {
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
function extrai(modelo: Modelo, primeira: readonly Texto[], todos: readonly Texto[]): Fisico {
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
export type ComplementoInformeRendimentosBndesIn2060 = Readonly<Record<never, never>>;

/** Informe de rendimentos do BNDES ("Comprovante de Rendimentos Pagos e de Imposto sobre a Renda Retido na Fonte"). */
export class EstencilInformeRendimentosBndesIn2060
  implements Estencil<DadosExtraidosInformeRendimentosBndesIn2060, ComplementoInformeRendimentosBndesIn2060> {
  readonly id = "informe-rendimentos-bndes-in2060" as const;
  readonly badge = { icone: "bndes.svg", alt: "BNDES", texto: "Informe de rendimentos (IN nº 2.060/2021)" };
  readonly nome = { singular: "informe de rendimentos do BNDES", plural: "informes de rendimentos do BNDES" };
  private readonly db = inject(Database);

  async tentaExtrair(documento: Documento): Promise<DadosExtraidosInformeRendimentosBndesIn2060 | undefined> {
    const pdf = await documento.comoPdf();
    if (!pdf) return undefined;
    const primeira = await pdf.textos(1);
    const [modelo, confianca] = MODELOS
      .map(modelo => [modelo, fracaoDeRotulos(primeira, rotulos(modelo))] as const)
      .reduce((melhor, outro) => outro[1] > melhor[1] ? outro : melhor);
    if (confianca < CONFIANCA_MINIMA) return undefined;
    const todos = [...primeira];
    for (let pagina = 2; pagina <= pdf.paginas; pagina++) todos.push(...await pdf.textos(pagina));
    const fisico = extrai(modelo, primeira, todos);
    const importado = await documento.jaImportado();
    return {
      estencilId: "informe-rendimentos-bndes-in2060", confianca, resumo: resumo(fisico), fisico,
      ...(importado && { importado }),
    };
  }

  podeSalvar(extraido: DadosExtraidosInformeRendimentosBndesIn2060): true | Impedimento {
    return inedito(extraido);
  }

  complementoInicial(): ComplementoInformeRendimentosBndesIn2060 {
    return {};
  }

  async formulario() {
    return (await import("./informe-rendimentos-in2060-form")).EstencilInformeRendimentosBndesIn2060Form;
  }

  async salva(
    documento: Documento,
    extraido: DadosExtraidosInformeRendimentosBndesIn2060,
    _complemento: ComplementoInformeRendimentosBndesIn2060,
  ): Promise<void> {
    await this.db.transaction(async tx => {
      const id = await gravaArquivo(tx, documento, extraido.estencilId);
      await tx.execute(
        "INSERT INTO arquivo_informe_rendimentos_bndes_in2060 (arquivo_id, json_extraido) VALUES ($1, $2)",
        [id, JSON.stringify(extraido)],
      );
      await gravaLiquido(tx, extraido.resumo);
    });
  }
}

/** Os itens dos quadros 3 a 5, cada um no campo do informe sem leiaute. */
function campos(
  { tributaveis: t, isentos: i, exclusivos: e }: Resumo<Fisico>,
): readonly (readonly [CampoDoInforme, string | null])[] {
  return [
    ["tributaveis.totalDosRendimentos", t.totalDosRendimentos],
    ["tributaveis.previdenciaOficial", t.previdenciaOficial],
    ["tributaveis.previdenciaComplementar", t.previdenciaComplementar],
    ["tributaveis.pensaoAlimenticia", t.pensaoAlimenticia],
    ["tributaveis.impostoRetido", t.impostoRetido],
    // o 4.1 deste leiaute é "exceto a parcela isenta do 13º", que virou o 4.2
    ["isentos.aposentadoria65AnosSemDecimoTerceiro", i.aposentadoria65Anos],
    ["isentos.decimoTerceiroDaAposentadoria65Anos", i.decimoTerceiroDaAposentadoria65Anos],
    ["isentos.diariasEAjudasDeCusto", i.diariasEAjudasDeCusto],
    ["isentos.molestiaGrave", i.molestiaGrave],
    ["isentos.lucrosEDividendos", i.lucrosEDividendos],
    ["isentos.microempresa", i.microempresa],
    ["isentos.indenizacoes", i.indenizacoes],
    ["isentos.jurosDeMora", i.jurosDeMora],
    ["isentos.outros", i.outros],
    ["exclusivos.decimoTerceiro", e.decimoTerceiro],
    ["exclusivos.impostoRetidoSobreODecimoTerceiro", e.impostoRetidoSobreODecimoTerceiro],
    ["exclusivos.outros", e.outros],
  ];
}

/**
 * Grava o informe líquido: o ano-calendário, o CNPJ da fonte pagadora e os itens dos quadros 3 a 5, cada um no campo
 * do informe sem leiaute. Item não lido não vira registro. O quadro 6 fica só no extraído.
 */
async function gravaLiquido(tx: Queryable, resumo: Resumo<Fisico>): Promise<void> {
  const ano = resumo.cabecalho.anoCalendario?.match(/^Ano-Calendário de (\d{4})$/)?.[1];
  if (ano === undefined) throw new Error(`Ano-calendário ilegível: ${String(resumo.cabecalho.anoCalendario)}`);
  const cnpj = resumo.fontePagadora.cnpj;
  if (cnpj === null) throw new Error("Informe sem o CNPJ da fonte pagadora");
  // non-ANSI: RETURNING (SQLite 3.35+, MariaDB 10.5+)
  const [linha] = await tx.query(
    "INSERT INTO informe_rendimentos_irpf (ano_calendario, cnpj) VALUES ($1, $2) RETURNING id",
    [Number(ano), cnpj],
  );
  const id = linha?.["id"];
  if (typeof id !== "number")
    throw new Error(`INSERT em informe_rendimentos_irpf não devolveu id numérico: ${String(id)}`);

  for (const [campo, texto] of campos(resumo)) {
    if (texto === null) continue;
    await tx.execute(
      "INSERT INTO informe_rendimentos_irpf_campo (informe_id, campo, valor) VALUES ($1, $2, $3)",
      [id, campo, decimal(leValor(texto))],
    );
  }
}
