import type { Modelo } from "../modelo";
import type { ItemDeIsentosIn2060 } from "./informe-rendimentos-in2060";

/**
 * O modelo que parece saído do SAP: A4 (595 × 842), numa página só. O quadro 6 tem sempre um bloco, e um só: sem
 * rendimento recebido acumuladamente, o bloco vem com "(especificar)" e os valores zerados, e o estêncil o descarta. As
 * caixas são da amostra.
 */
export const MODELO_SAP: Modelo<ItemDeIsentosIn2060> = {
  titulos: [
    { texto: "Comprovante de Rendimentos Pagos e de", caixa: [340, 37, 525, 50] },
    { texto: "Imposto sobre a Renda Retido na Fonte", caixa: [340, 50, 525, 60] },
    { texto: "1. FONTE PAGADORA PESSOA JURÍDICA OU PESSOA FÍSICA", caixa: [30, 114, 300, 121] },
    { texto: "2. PESSOA FÍSICA BENEFICIÁRIA DOS RENDIMENTOS", caixa: [30, 148, 300, 158] },
    { texto: "3. RENDIMENTOS TRIBUTÁVEIS, DEDUÇÕES E IMPOSTO SOBRE A RENDA RETIDO NA FONTE", caixa: [30, 204, 480, 216] },
    { texto: "4. RENDIMENTOS ISENTOS E NÃO TRIBUTÁVEIS", caixa: [30, 287, 480, 298] },
    { texto: "5. RENDIMENTOS SUJEITOS A TRIBUTAÇÃO EXCLUSIVA (RENDIMENTO LÍQUIDO)", caixa: [30, 437, 480, 448] },
    {
      texto: "6. RENDIMENTOS RECEBIDOS ACUMULADAMENTE - Art. 12-A da Lei nº 7.713, de 1988 (sujeitos a tributação exclusiva)",
      caixa: [30, 485, 560, 496],
    },
  ],
  cabecalho: {
    exercicio: [100, 68, 300, 84],
    anoCalendario: [340, 62, 525, 82],
  },
  // o SAP escreve "Nome Empresarial/Nome Completo" e "Nome completo" em pedaços: o rótulo é o primeiro pedaço
  fontePagadora: {
    cnpj: { texto: "CNPJ/CPF", caixa: [30, 121, 200, 145] },
    nome: { texto: "Nome", caixa: [200, 121, 560, 145] },
  },
  beneficiario: {
    cpf: { texto: "CPF", caixa: [30, 158, 200, 181] },
    nome: { texto: "Nome", caixa: [200, 158, 560, 181] },
    natureza: { texto: "Natureza do Rendimento", caixa: [30, 181, 560, 204] },
  },
  rotuloX: [30, 480],
  valorX: [480, 560],
  tributaveis: {
    totalDosRendimentos: { rotulo: "1. Total de Rendimentos (inclusive férias)", topo: 218, base: 230 },
    previdenciaOficial: { rotulo: "2. Contribuição Previdenciária Oficial", topo: 230, base: 241 },
    previdenciaComplementar: {
      rotulo: "3. Contribuição a entidades de previdência complementar, pública ou privada, e a fundos de aposentadoria programada",
      topo: 241, base: 262,
    },
    pensaoAlimenticia: { rotulo: "4. Pensão alimentícia", topo: 263, base: 275 },
    impostoRetido: { rotulo: "5. Imposto sobre a renda retido na fonte (IRRF)", topo: 275, base: 287 },
  },
  isentos: {
    aposentadoria65Anos: {
      rotulo: "1. Parcela isenta dos proventos de aposentadoria, reserva remunerada, reforma e pensão (65 anos ou mais), exceto a",
      topo: 300, base: 321,
    },
    decimoTerceiroDaAposentadoria65Anos: {
      rotulo: "2. Parcela isenta do 13º salário de aposentadoria, reserva remunerada, reforma e pensão (65 anos ou mais)",
      topo: 322, base: 334,
    },
    diariasEAjudasDeCusto: { rotulo: "3. Diárias e Ajudas de Custo", topo: 334, base: 346 },
    molestiaGrave: {
      rotulo: "4. Pensão e proventos de aposentadoria ou reforma por moléstia grave; proventos de aposentadoria ou reforma por acidente",
      topo: 346, base: 367,
    },
    lucrosEDividendos: {
      rotulo: "5. Lucros e dividendos, apurados a partir de 1996, pagos por pessoa jurídica (lucro real, presumido ou arbitrado)",
      topo: 368, base: 380,
    },
    microempresa: {
      rotulo: "6. Valores pagos ao titular ou sócio de microempresa ou empresa de pequeno porte, exceto pró-labore, aluguéis ou serviços",
      topo: 380, base: 401,
    },
    indenizacoes: {
      rotulo: "7. Indenizações por rescisão de contrato de trabalho, inclusive a título de PDV, e por acidente de trabalho",
      topo: 402, base: 413,
    },
    jurosDeMora: {
      rotulo: "8. Juros de mora recebidos, devidos pelo atraso no pagamento de remuneração por exercício de emprego, cargo ou função",
      topo: 413, base: 425,
    },
    // o SAP escreve o rótulo e a descrição em textos separados
    outros: { rotulo: "9. Outros", topo: 425, base: 437 },
  },
  // a descrição vem em textos próprios, depois de "9. Outros" e "(especificar):"
  descricaoDosOutrosX: [120, 480],
  exclusivos: {
    decimoTerceiro: { rotulo: "1. 13° (décimo terceiro) salário", topo: 450, base: 462 },
    impostoRetidoSobreODecimoTerceiro: {
      rotulo: "2. Imposto sobre a renda retido na fonte sobre 13º (décimo terceiro) salário",
      topo: 462, base: 473,
    },
    outros: { rotulo: "3. Outros", topo: 473, base: 485 },
  },
  processo: {
    meses: [430, -5, 485, 10],
    natureza: [30, 10, 330, 22],
    totalTributavel: [480, 26, 560, 38],
    exclusao: [480, 38, 560, 49],
    previdenciaOficial: [480, 49, 560, 61],
    pensaoAlimenticia: [480, 61, 560, 72],
    impostoRetido: [480, 72, 560, 84],
    isentosMolestiaGrave: [480, 84, 560, 96],
  },
  responsavel: {
    nome: { texto: "Nome", caixa: [30, 8, 280, 40] },
    data: { texto: "Data", caixa: [280, 8, 350, 40] },
  },
};
