import type { Modelo } from "../modelo";
import type { ItemDeIsentosIn2060 } from "./informe-rendimentos-in2060";

/**
 * O modelo que parece saído do Excel: página maior que a A4 (804 × 1138), em 2 páginas. O quadro 6 tem um bloco por
 * processo. As caixas são da amostra.
 */
export const MODELO_EXCEL: Modelo<ItemDeIsentosIn2060> = {
  titulos: [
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
  ],
  cabecalho: {
    exercicio: [200, 105, 350, 122],
    anoCalendario: [480, 105, 700, 122],
  },
  fontePagadora: {
    cnpj: { texto: "CNPJ/CPF", caixa: [78, 190, 420, 222] },
    nome: { texto: "Nome Empresarial/Nome Completo", caixa: [420, 190, 760, 222] },
  },
  beneficiario: {
    cpf: { texto: "CPF", caixa: [78, 243, 420, 273] },
    nome: { texto: "Nome completo", caixa: [420, 243, 760, 273] },
    natureza: { texto: "Natureza do Rendimento", caixa: [78, 273, 760, 304] },
  },
  rotuloX: [78, 600],
  valorX: [600, 760],
  tributaveis: {
    totalDosRendimentos: { rotulo: "1. Total de Rendimentos (inclusive férias)", topo: 325, base: 341 },
    previdenciaOficial: { rotulo: "2. Contribuição Previdenciária Oficial", topo: 342, base: 358 },
    previdenciaComplementar: {
      rotulo: "3. Contribuição a entidades de previdência complementar, pública ou privada, e a fundos de aposentadoria programada",
      topo: 360, base: 389,
    },
    pensaoAlimenticia: { rotulo: "4. Pensão alimentícia", topo: 390, base: 406 },
    impostoRetido: { rotulo: "5. Imposto sobre a renda retido na fonte (IRRF)", topo: 407, base: 425 },
  },
  isentos: {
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
  },
  // a descrição vem no mesmo texto do rótulo: "9. Outros: [Aux. Creche]"
  descricaoDosOutrosX: [78, 600],
  exclusivos: {
    decimoTerceiro: { rotulo: "1. 13° (décimo terceiro) salário", topo: 682, base: 700 },
    impostoRetidoSobreODecimoTerceiro: {
      rotulo: "2. Imposto sobre a renda retido na fonte sobre 13º (décimo terceiro) salário",
      topo: 702, base: 722,
    },
    outros: { rotulo: "3. Outros", topo: 724, base: 742 },
  },
  processo: {
    meses: [690, -3, 760, 12],
    natureza: [78, 12, 600, 27],
    totalTributavel: [600, 27, 760, 45],
    exclusao: [600, 45, 760, 63],
    previdenciaOficial: [600, 63, 760, 81],
    pensaoAlimenticia: [600, 81, 760, 99],
    impostoRetido: [600, 99, 760, 117],
    isentosMolestiaGrave: [600, 117, 760, 140],
  },
  responsavel: {
    nome: { texto: "Nome", caixa: [78, 15, 420, 45] },
    data: { texto: "Data", caixa: [420, 15, 560, 45] },
  },
};
