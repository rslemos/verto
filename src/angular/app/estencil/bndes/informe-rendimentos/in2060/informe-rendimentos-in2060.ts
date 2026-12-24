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

// o PDF parece saído do Excel: página maior que a A4 (804 × 1138), em 2 páginas; as caixas são da amostra

/** Um item dos quadros 3 a 5: uma linha, com o rótulo à esquerda e o valor, sem rótulo, alinhado à direita. */
interface Item {
  /** O começo do rótulo, como no PDF; `undefined` se o rótulo traz dado. */
  readonly rotulo: string | undefined;
  readonly topo: number;
  readonly base: number;
}

/** Os textos fixos fora dos campos: o título do comprovante e os títulos dos quadros 1 a 6. */
const TITULOS: readonly Rotulo[] = [
  { texto: "Comprovante de Rendimentos Pagos e de", caixa: [440, 58, 720, 75] },
  { texto: "Imposto sobre a Renda Retido na Fonte", caixa: [440, 74, 720, 90] },
  { texto: "1. FONTE PAGADORA PESSOA JURÍDICA OU PESSOA FÍSICA", caixa: [78, 172, 420, 188] },
  { texto: "2. PESSOA FÍSICA BENEFICIÁRIA DOS RENDIMENTOS", caixa: [78, 224, 420, 240] },
  { texto: "3. RENDIMENTOS TRIBUTÁVEIS, DEDUÇÕES E IMPOSTO SOBRE A RENDA RETIDO NA FONTE", caixa: [78, 305, 600, 322] },
  { texto: "4. RENDIMENTOS ISENTOS E NÃO TRIBUTÁVEIS", caixa: [78, 428, 600, 445] },
  { texto: "5. RENDIMENTOS SUJEITOS A TRIBUTAÇÃO EXCLUSIVA (RENDIMENTO LÍQUIDO)", caixa: [78, 660, 600, 677] },
  {
    texto: "6. RENDIMENTOS RECEBIDOS ACUMULADAMENTE - Art. 12-A da Lei nº 7.713, de 1988 (sujeitos a tributação exclusiva)",
    caixa: [78, 744, 760, 760],
  },
];

/** Sem rótulo: o ano vem junto do texto fixo, no mesmo texto do PDF. */
const CABECALHO: { readonly [C in keyof Cabecalho]: Caixa } = {
  exercicio: [200, 105, 350, 122],
  anoCalendario: [480, 105, 700, 122],
};

const FONTE_PAGADORA: { readonly [C in keyof FontePagadora]: Rotulo } = {
  cnpj: { texto: "CNPJ/CPF", caixa: [78, 190, 420, 222] },
  nome: { texto: "Nome Empresarial/Nome Completo", caixa: [420, 190, 760, 222] },
};

const BENEFICIARIO: { readonly [C in keyof Beneficiario]: Rotulo } = {
  cpf: { texto: "CPF", caixa: [78, 243, 420, 273] },
  nome: { texto: "Nome completo", caixa: [420, 243, 760, 273] },
  natureza: { texto: "Natureza do Rendimento", caixa: [78, 273, 760, 304] },
};

/** Quadros 3 a 5: a faixa horizontal dos rótulos dos itens. */
const ROTULO_X: readonly [number, number] = [78, 600];

/** Quadros 3 a 5: a faixa horizontal dos valores dos itens. */
const VALOR_X: readonly [number, number] = [600, 760];

const TRIBUTAVEIS: { readonly [C in keyof Tributaveis]: Item } = {
  totalDosRendimentos: { rotulo: "1. Total de Rendimentos (inclusive férias)", topo: 325, base: 341 },
  previdenciaOficial: { rotulo: "2. Contribuição Previdenciária Oficial", topo: 342, base: 358 },
  previdenciaComplementar: {
    rotulo: "3. Contribuição a entidades de previdência complementar, pública ou privada, e a fundos de aposentadoria programada",
    topo: 360, base: 389,
  },
  pensaoAlimenticia: { rotulo: "4. Pensão alimentícia", topo: 390, base: 406 },
  impostoRetido: { rotulo: "5. Imposto sobre a renda retido na fonte (IRRF)", topo: 407, base: 425 },
};

const ISENTOS: { readonly [C in Exclude<keyof Isentos, "descricaoDosOutros">]: Item } = {
  aposentadoria65Anos: {
    rotulo: "1. Parcela isenta dos proventos de aposentadoria, reserva remunerada, reforma e pensão (65 anos ou mais), exceto a",
    topo: 450, base: 476,
  },
  decimoTerceiroDaAposentadoria65Anos: {
    rotulo: "2. Parcela isenta do 13º salário de aposentadoria, reserva remunerada, reforma e pensão (65 anos ou mais)",
    topo: 478, base: 494,
  },
  diariasEAjudasDeCusto: { rotulo: "3. Diárias e Ajudas de Custo", topo: 494, base: 510 },
  molestiaGrave: {
    rotulo: "4. Pensão e proventos de aposentadoria ou reforma por moléstia grave; proventos de aposentadoria ou reforma por acidente em",
    topo: 512, base: 538,
  },
  lucrosEDividendos: {
    rotulo: "5. Lucros e dividendos, apurados a partir de 1996, pagos por pessoa jurídica (lucro real, presumido ou arbitrado)",
    topo: 540, base: 558,
  },
  microempresa: {
    rotulo: "6. Valores pagos ao titular ou sócio de microempresa ou empresa de pequeno porte, exceto pró-labore, aluguéis ou serviços",
    topo: 560, base: 586,
  },
  indenizacoes: {
    rotulo: "7. Indenizações por rescisão de contrato de trabalho, inclusive a título de PDV, e por acidente de trabalho",
    topo: 588, base: 610,
  },
  jurosDeMora: {
    rotulo: "8. Juros de mora recebidos, devidos pelo atraso no pagamento de remuneração por exercício de emprego, cargo ou função",
    topo: 612, base: 634,
  },
  outros: { rotulo: undefined, topo: 636, base: 656 },
};

/**
 * Quadro 4, item 9: a faixa horizontal da descrição dada pela fonte pagadora. A descrição vem no mesmo texto do
 * rótulo: "9. Outros: [Aux. Creche]".
 */
const DESCRICAO_DOS_OUTROS_X: readonly [number, number] = [78, 600];

const EXCLUSIVOS: { readonly [C in keyof Exclusivos]: Item } = {
  decimoTerceiro: { rotulo: "1. 13° (décimo terceiro) salário", topo: 682, base: 700 },
  impostoRetidoSobreODecimoTerceiro: {
    rotulo: "2. Imposto sobre a renda retido na fonte sobre 13º (décimo terceiro) salário",
    topo: 702, base: 722,
  },
  outros: { rotulo: "3. Outros", topo: 724, base: 742 },
};

/** Quadro 6: as caixas de um bloco, medidas a partir da linha do número do processo. */
const CAIXAS_DO_PROCESSO: { readonly [C in Exclude<keyof Processo, "numero">]: Caixa } = {
  meses: [690, -3, 760, 12],
  natureza: [78, 12, 600, 27],
  totalTributavel: [600, 27, 760, 45],
  exclusao: [600, 45, 760, 63],
  previdenciaOficial: [600, 63, 760, 81],
  pensaoAlimenticia: [600, 81, 760, 99],
  impostoRetido: [600, 99, 760, 117],
  isentosMolestiaGrave: [600, 117, 760, 140],
};

/** Quadro 8: os campos com o rótulo em cima, medidos a partir do título do quadro. */
const CAIXAS_DO_RESPONSAVEL: { readonly [C in keyof Responsavel]: Rotulo } = {
  nome: { texto: "Nome", caixa: [78, 15, 420, 45] },
  data: { texto: "Data", caixa: [420, 15, 560, 45] },
};

function valor({ topo, base }: Item): Caixa {
  return [VALOR_X[0], topo, VALOR_X[1], base];
}

function rotulosDosItens(itens: { readonly [campo: string]: Item }): Rotulo[] {
  const [x0, x1] = ROTULO_X;
  return Object.values(itens).flatMap(({ rotulo, topo, base }) =>
    rotulo === undefined ? [] : [{ texto: rotulo, caixa: [x0, topo, x1, base] }]);
}

/** Os textos fixos: os títulos e os rótulos dos campos. */
const ROTULOS: readonly Rotulo[] = [
  ...TITULOS,
  ...Object.values(FONTE_PAGADORA),
  ...Object.values(BENEFICIARIO),
  ...rotulosDosItens(TRIBUTAVEIS),
  ...rotulosDosItens(ISENTOS),
  ...rotulosDosItens(EXCLUSIVOS),
];

// o quadro 6 tem um bloco por processo, e a quantidade varia: as caixas de cada bloco são medidas a partir da linha
// do número do processo
const PROCESSO = /^6\.\d+ Número do processo:/;

function processos(textos: readonly Texto[]): Processo[] {
  return textos
    .filter(t => PROCESSO.test(t.texto))
    .sort((a, b) => a.pagina - b.pagina || a.y - b.y)
    .map(numero => ({
      numero,
      ...mapeia(CAIXAS_DO_PROCESSO, ([x0, topo, x1, base]) =>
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

function responsavel(textos: readonly Texto[], titulo: Texto | undefined): Responsavel {
  const daPagina = textos.filter(t => t.pagina === titulo?.pagina);
  return mapeia(CAIXAS_DO_RESPONSAVEL, ({ texto, caixa: [x0, topo, x1, base] }) => titulo === undefined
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

/** O físico lido no lugar dos campos: `primeira` são os textos da página 1, e `todos` os do PDF todo. */
function extrai(primeira: readonly Texto[], todos: readonly Texto[]): Fisico {
  const { outros } = ISENTOS;
  const [x0, x1] = DESCRICAO_DOS_OUTROS_X;
  const complementares = todos.find(t => t.texto === COMPLEMENTARES);
  const doResponsavel = todos.find(t => t.texto === RESPONSAVEL);
  return {
    cabecalho: mapeia(CABECALHO, caixa => semRotulo(primeira, caixa)),
    fontePagadora: mapeia(FONTE_PAGADORA, rotulo => abaixoDoRotulo(primeira, rotulo)),
    beneficiario: mapeia(BENEFICIARIO, rotulo => abaixoDoRotulo(primeira, rotulo)),
    tributaveis: mapeia(TRIBUTAVEIS, item => semRotulo(primeira, valor(item))),
    isentos: {
      ...mapeia(ISENTOS, item => semRotulo(primeira, valor(item))),
      descricaoDosOutros: descricaoDosOutros(semRotulo(primeira, [x0, outros.topo, x1, outros.base])),
    },
    exclusivos: mapeia(EXCLUSIVOS, item => semRotulo(primeira, valor(item))),
    processos: processos(todos),
    informacoesComplementares:
      complementares === undefined ? [] : abaixoDoTitulo(todos, complementares, doResponsavel),
    responsavel: responsavel(todos, doResponsavel),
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
    const confianca = fracaoDeRotulos(primeira, ROTULOS);
    if (confianca < CONFIANCA_MINIMA) return undefined;
    const todos = [...primeira];
    for (let pagina = 2; pagina <= pdf.paginas; pagina++) todos.push(...await pdf.textos(pagina));
    const fisico = extrai(primeira, todos);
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
