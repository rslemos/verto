import type { Modelo } from "../modelo";
import type { ItemDeIsentosIn1682 } from "./informe-rendimentos-in1682";

/**
 * O modelo que parece saído do SAP: A4 (595 × 842), numa página só. Duas versões do SAP escrevem alguns rótulos de
 * jeitos diferentes (ex.: "Total de Rendimentos" e "Total dos Rendimentos"): vale qualquer um. As caixas são das
 * amostras.
 */
export const MODELO_SAP: Modelo<ItemDeIsentosIn1682> = {
  titulos: [
    { texto: "Comprovante de Rendimentos Pagos e de", caixa: [340, 37, 525, 50] },
    { texto: "Imposto sobre a Renda Retido na Fonte", caixa: [340, 50, 525, 60] },
    { texto: "1. FONTE PAGADORA PESSOA JURÍDICA OU PESSOA FÍSICA", caixa: [30, 106, 300, 113] },
    { texto: "2. PESSOA FÍSICA BENEFICIÁRIA DOS RENDIMENTOS", caixa: [30, 140, 300, 150] },
    { texto: "3. RENDIMENTOS TRIBUTÁVEIS, DEDUÇÕES E IMPOSTO SOBRE A RENDA RETIDO NA FONTE", caixa: [30, 204, 480, 216] },
    { texto: "4. RENDIMENTOS ISENTOS E NÃO TRIBUTÁVEIS", caixa: [30, 287, 480, 298] },
    { texto: "5. RENDIMENTOS SUJEITOS A TRIBUTAÇÃO EXCLUSIVA (RENDIMENTO LÍQUIDO)", caixa: [30, 403, 480, 414] },
    {
      texto: [
        "6. RENDIMENTOS RECEBIDOS ACUMULADAMENTE - Art. 12-A da Lei nº 7.713, de 1988 (sujeitos a tributação exclusiva)",
        "6. RENDIMENTOS RECEBIDOS ACUMULADAMENTE - Art. 12-A da Lei nº 7.713, de 1988 (sujeitos à tributação exclusiva)",
      ],
      caixa: [30, 452, 560, 463],
    },
  ],
  cabecalho: {
    exercicio: [100, 68, 300, 84],
    anoCalendario: [340, 62, 525, 82],
  },
  // o SAP escreve "Nome Empresarial/Nome Completo" e "Nome completo" em pedaços: o rótulo é o primeiro pedaço
  fontePagadora: {
    cnpj: { texto: "CNPJ/CPF", caixa: [30, 112, 200, 136] },
    nome: { texto: "Nome", caixa: [200, 112, 560, 136] },
  },
  beneficiario: {
    cpf: { texto: "CPF", caixa: [30, 149, 200, 172] },
    nome: { texto: "Nome", caixa: [200, 149, 560, 172] },
    natureza: { texto: "Natureza do Rendimento", caixa: [30, 172, 560, 204] },
  },
  rotuloX: [30, 480],
  valorX: [480, 560],
  tributaveis: {
    totalDosRendimentos: {
      rotulo: ["1. Total de Rendimentos (inclusive férias)", "1. Total dos Rendimentos (inclusive férias)"],
      topo: 218, base: 230,
    },
    previdenciaOficial: { rotulo: "2. Contribuição Previdenciária Oficial", topo: 230, base: 241 },
    previdenciaComplementar: {
      rotulo: [
        "3. Contribuição a entidades de previdência complementar, pública ou privada, e a fundos de aposentadoria programada",
        "3. Contribuições a entidades de previdência complementar, pública ou privada, e a fundos de aposentadoria programada",
      ],
      topo: 241, base: 262,
    },
    pensaoAlimenticia: {
      rotulo: ["4. Pensão alimentícia", "4. Pensão alimentícia (preencher também o quadro 7)"],
      topo: 263, base: 275,
    },
    impostoRetido: { rotulo: "5. Imposto sobre a renda retido na fonte", topo: 275, base: 287 },
  },
  isentos: {
    aposentadoria65Anos: {
      rotulo: [
        "1. Parcela isenta dos proventos de aposentadoria, reforma, reserva remunerada e pensão (65 anos ou mais)",
        "1. Parcela isenta dos proventos de aposentadoria, reserva remunerada, reforma e pensão (65 anos ou mais)",
      ],
      topo: 300, base: 312,
    },
    diariasEAjudasDeCusto: { rotulo: ["2. Diárias e Ajudas de Custo", "2. Diárias e ajudas de custo"], topo: 312, base: 323 },
    molestiaGrave: {
      rotulo: [
        "3. Pensão e proventos de aposentadoria ou reforma por moléstia grave; proventos de aposentadoria ou reforma por acidente",
        "3. Pensão e proventos de aposentadoria ou reforma por moléstia grave, proventos de aposentadoria ou reforma por acidente",
      ],
      topo: 323, base: 346,
    },
    lucrosEDividendos: {
      rotulo: "4. Lucros e dividendos, apurados a partir de 1996, pagos por pessoa jurídica (lucro real, presumido ou arbitrado)",
      topo: 346, base: 357,
    },
    microempresa: {
      rotulo: "5. Valores pagos ao titular ou sócio de microempresa ou empresa de pequeno porte, exceto pró-labore, aluguéis ou serviços",
      topo: 357, base: 380,
    },
    indenizacoes: {
      rotulo: [
        "6. Indenizações por rescisão de contrato de trabalho, inclusive a título de PDV, e por acidente de trabalho",
        "6. Indenizações por recisão de contrato de trabalho, inclusive a título de PDV e por acidente de trabalho",
      ],
      topo: 380, base: 391,
    },
    // o SAP escreve o rótulo e a descrição em textos separados
    outros: { rotulo: "7. Outros", topo: 391, base: 402 },
  },
  // a descrição vem em textos próprios, depois de "7. Outros" e "(especificar):"
  descricaoDosOutrosX: [120, 480],
  exclusivos: {
    decimoTerceiro: {
      rotulo: ["1. 13° (décimo terceiro) salário", "1. 13º (décimo terceiro) salário"],
      topo: 416, base: 428,
    },
    impostoRetidoSobreODecimoTerceiro: {
      rotulo: "2. Imposto sobre a renda retido na fonte sobre 13º (décimo terceiro) salário",
      topo: 428, base: 439,
    },
    outros: { rotulo: "3. Outros", topo: 439, base: 451 },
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
