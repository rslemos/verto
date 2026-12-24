/**
 * Os campos do informe de rendimentos, sem o leiaute da Receita. Cada leiaute numera os itens do jeito dele: o "Outros"
 * do quadro 4, por exemplo, é o 4.7 na IN 1.682/2016 e o 4.9 na IN 2.060/2021. O estêncil de cada leiaute diz em que
 * campo cai cada item. O líquido grava o campo, e a predição explica e prevê o campo.
 *
 * Cada campo com o nome curto dele, na ordem do informe.
 */
export const CAMPOS = {
  "tributaveis.totalDosRendimentos": "Rendimentos tributáveis (inclusive férias)",
  "tributaveis.previdenciaOficial": "Previdência oficial",
  "tributaveis.previdenciaComplementar": "Previdência complementar e Fapi",
  "tributaveis.pensaoAlimenticia": "Pensão alimentícia",
  "tributaveis.impostoRetido": "Imposto retido na fonte",
  // a IN 2.060/2021 separa o 13º da aposentadoria (65 anos ou mais) num item próprio: o item antigo não é a soma dos
  // novos, e por isso são três campos
  "isentos.aposentadoria65AnosComDecimoTerceiro": "Aposentadoria (65 anos ou mais), com o 13º",
  "isentos.aposentadoria65AnosSemDecimoTerceiro": "Aposentadoria (65 anos ou mais), sem o 13º",
  "isentos.decimoTerceiroDaAposentadoria65Anos": "13º da aposentadoria (65 anos ou mais)",
  "isentos.diariasEAjudasDeCusto": "Diárias e ajudas de custo",
  "isentos.molestiaGrave": "Moléstia grave ou acidente em serviço",
  "isentos.lucrosEDividendos": "Lucros e dividendos",
  "isentos.microempresa": "Titular ou sócio de microempresa",
  "isentos.indenizacoes": "Indenizações por rescisão",
  "isentos.jurosDeMora": "Juros de mora",
  "isentos.outros": "Isentos: outros",
  "exclusivos.decimoTerceiro": "13º salário",
  "exclusivos.impostoRetidoSobreODecimoTerceiro": "Imposto retido sobre o 13º",
  "exclusivos.outros": "Tributação exclusiva: outros",
} as const;

export type CampoDoInforme = keyof typeof CAMPOS;
