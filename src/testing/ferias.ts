import type { DadosExtraidosFeriasBndes } from "../angular/app/estencil/bndes/ferias";
import type { Fisico } from "../angular/app/estencil/bndes/ferias";
import { resumo } from "../angular/app/estencil/resumo";
import type { Texto } from "../angular/app/pdf/pdf";

function texto(texto: string): Texto {
  return { texto, pagina: 1, x: 10, y: 20, largura: 30, altura: 9 };
}

// inventado: um provento e um desconto, e alguns campos que o estêncil não leu
const FISICO: Fisico = {
  cabecalho: {
    dataEmissao: texto("02.01.2026"), empresa: texto("Empresa Inventada S.A."), pagina: texto("1"),
    nome: texto("Fulano de Tal"), matricula: texto("0000123"), lotacao: texto("Departamento Fictício"),
    cargo: texto("Analista"), plano: undefined, funcao: undefined, banco: texto("Banco Fictício S.A."),
    conta: texto("98765-4"), dataCredito: texto("30.01.2026"), periodoAquisitivo: texto("01.03.2024 a 28.02.2025"),
    periodosConcedidos: texto("02.02.2026 a 21.02.2026"),
  },
  rubricas: [
    { codigo: texto("Q100"), descricao: texto("Férias"), quantidade: texto("20,00"), proventos: texto("3.000,00"),
      descontos: undefined },
    { codigo: texto("Q900"), descricao: texto("IRRF (férias)"), quantidade: undefined, proventos: undefined,
      descontos: texto("400,00") },
  ],
  totais: { proventos: texto("3.000,00"), descontos: texto("400,00") },
  valorLiquido: texto("2.600,00"),
  recibo: {
    empresa: texto("Empresa Inventada S.A."), matricula: texto("0000123"), lotacao: texto("Departamento Fictício"),
    dataComunicacao: texto("02.01.2026"), nome: texto("Fulano de Tal"), periodoAquisitivo: texto("01.03.2024 a 28.02.2025"),
    periodosConcedidos: texto("02.02.2026 a 21.02.2026"),
    situacao: texto("Recibo de quitação de férias registrado eletronicamente pelo empregado em 05.01.2026"),
  },
};

/** Um comprovante de férias inventado, como o estêncil de férias do BNDES o extrairia. */
export const FERIAS: DadosExtraidosFeriasBndes = {
  estencilId: "ferias-bndes",
  confianca: 1,
  rotulos: [],
  resumo: resumo(FISICO),
  fisico: FISICO,
};
