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
};

/** Um informe de rendimentos inventado, como o estêncil do informe do BNDES o extrairia. */
export const INFORME: DadosExtraidosInformeRendimentosBndesIn2060 = {
  estencilId: "informe-rendimentos-bndes-in2060",
  confianca: 1,
  resumo: resumo(FISICO),
  fisico: FISICO,
};
