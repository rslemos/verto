export type Sinal = "positivo" | "negativo";

/**
 * Os campos do informe de rendimentos, sem o leiaute da Receita. Cada leiaute numera os itens do jeito dele: o "Outros"
 * do quadro 4, por exemplo, é o 4.7 na IN 1.682/2016 e o 4.9 na IN 2.060/2021. O estêncil de cada leiaute diz em que
 * campo cai cada item. O líquido grava o campo, e a predição explica e prevê o campo.
 *
 * Cada campo com o nome curto dele e o sinal que as verbas dele costumam ter nos pagamentos, na ordem do informe. O
 * informe é sempre positivo; nos pagamentos, o desconto é negativo.
 */
export const CAMPOS = {
  "tributaveis.totalDosRendimentos": { nome: "Rendimentos tributáveis (inclusive férias)", sinal: "positivo" },
  "tributaveis.previdenciaOficial": { nome: "Previdência oficial", sinal: "negativo" },
  "tributaveis.previdenciaComplementar": { nome: "Previdência complementar e Fapi", sinal: "negativo" },
  "tributaveis.pensaoAlimenticia": { nome: "Pensão alimentícia", sinal: "negativo" },
  "tributaveis.impostoRetido": { nome: "Imposto retido na fonte", sinal: "negativo" },
  // a IN 2.060/2021 separa o 13º da aposentadoria (65 anos ou mais) num item próprio: o item antigo não é a soma dos
  // novos, e por isso são três campos
  "isentos.aposentadoria65AnosComDecimoTerceiro": { nome: "Aposentadoria (65 anos ou mais), com o 13º", sinal: "positivo" },
  "isentos.aposentadoria65AnosSemDecimoTerceiro": { nome: "Aposentadoria (65 anos ou mais), sem o 13º", sinal: "positivo" },
  "isentos.decimoTerceiroDaAposentadoria65Anos": { nome: "13º da aposentadoria (65 anos ou mais)", sinal: "positivo" },
  "isentos.diariasEAjudasDeCusto": { nome: "Diárias e ajudas de custo", sinal: "positivo" },
  "isentos.molestiaGrave": { nome: "Moléstia grave ou acidente em serviço", sinal: "positivo" },
  "isentos.lucrosEDividendos": { nome: "Lucros e dividendos", sinal: "positivo" },
  "isentos.microempresa": { nome: "Titular ou sócio de microempresa", sinal: "positivo" },
  "isentos.indenizacoes": { nome: "Indenizações por rescisão", sinal: "positivo" },
  "isentos.jurosDeMora": { nome: "Juros de mora", sinal: "positivo" },
  "isentos.outros": { nome: "Isentos: outros", sinal: "positivo" },
  "exclusivos.decimoTerceiro": { nome: "13º salário", sinal: "positivo" },
  "exclusivos.impostoRetidoSobreODecimoTerceiro": { nome: "Imposto retido sobre o 13º", sinal: "negativo" },
  "exclusivos.outros": { nome: "Tributação exclusiva: outros", sinal: "positivo" },
} as const satisfies { readonly [campo: string]: { readonly nome: string; readonly sinal: Sinal } };

export type CampoDoInforme = keyof typeof CAMPOS;
