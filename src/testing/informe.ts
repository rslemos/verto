import type { DadosExtraidosInformeRendimentosBndesIn2060 } from "../angular/app/estencil/bndes/informe-rendimentos/in2060/informe-rendimentos-in2060";
import type { Fisico } from "../angular/app/estencil/bndes/informe-rendimentos/in2060/informe-rendimentos-in2060";
import { resumo } from "../angular/app/estencil/resumo";
import type { Texto } from "../angular/app/pdf/pdf";

function texto(texto: string): Texto {
  return { texto, pagina: 1, x: 10, y: 20, largura: 30, altura: 9 };
}

// inventado
const FISICO: Fisico = {
  cabecalho: { exercicio: texto("Exercício de 2027"), anoCalendario: texto("Ano-Calendário de 2026") },
  fontePagadora: { cnpj: texto("00.000.000/0001-00"), nome: texto("Empresa Inventada S.A.") },
  beneficiario: { cpf: texto("000.000.000-00"), nome: texto("Fulano de Tal"), natureza: texto("Rendimento do trabalho") },
  tributaveis: {
    totalDosRendimentos: texto("120.000,00"), previdenciaOficial: texto("10.000,00"),
    previdenciaComplementar: texto("14.400,00"), pensaoAlimenticia: texto("0,00"), impostoRetido: texto("25.000,00"),
  },
  isentos: {
    aposentadoria65Anos: texto("0,00"), decimoTerceiroDaAposentadoria65Anos: texto("0,00"),
    diariasEAjudasDeCusto: texto("0,00"), molestiaGrave: texto("0,00"), lucrosEDividendos: texto("0,00"),
    microempresa: texto("0,00"), indenizacoes: texto("0,00"), jurosDeMora: texto("0,00"),
    descricaoDosOutros: texto("Auxílio inventado"), outros: texto("1.200,00"),
  },
  exclusivos: { decimoTerceiro: texto("10.000,00"), impostoRetidoSobreODecimoTerceiro: texto("2.500,00"), outros: texto("8.000,00") },
  processos: [{
    numero: texto("6.1 Número do processo: 0000000-00.2020.0.00.0000"), meses: texto("12"),
    natureza: texto("Natureza do rendimento: inventada"), totalTributavel: texto("5.000,00"), exclusao: texto("0,00"),
    previdenciaOficial: texto("0,00"), pensaoAlimenticia: texto("0,00"), impostoRetido: texto("500,00"),
    isentosMolestiaGrave: texto("0,00"),
  }],
  informacoesComplementares: [texto("Plano de saúde inventado: R$ 1.000,00")],
  responsavel: { nome: texto("Beltrano de Tal"), data: texto("20.02.2027") },
};

/** Um informe de rendimentos inventado, como o estêncil do informe do BNDES o extrairia. */
export const INFORME: DadosExtraidosInformeRendimentosBndesIn2060 = {
  estencilId: "informe-rendimentos-bndes-in2060",
  confianca: 1,
  resumo: resumo(FISICO),
  fisico: FISICO,
};
