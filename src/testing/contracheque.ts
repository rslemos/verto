import type { DadosExtraidosPagamentoBndes } from "../angular/app/estencil/bndes/pagamento/pagamento";
import type { Fisico } from "../angular/app/estencil/bndes/pagamento/pagamento";
import { resumo } from "../angular/app/estencil/resumo";
import type { Texto } from "../angular/app/pdf/pdf";

function texto(texto: string): Texto {
  return { texto, pagina: 1, x: 10, y: 20, largura: 30, altura: 9 };
}

// inventado: um provento e um desconto, e alguns campos que o estêncil não leu
const FISICO: Fisico = {
  cabecalho: {
    empresa: texto("Empresa Inventada S.A."), cnpj: texto("00.000.000/0001-00"), pagina: texto("1 de 1"),
    predio: undefined, lotacao: texto("Departamento Fictício"), plano: undefined, matricula: texto("0000123"),
    nome: texto("Fulano de Tal"), cargo: texto("Analista"), funcao: undefined, admissao: texto("01.02.2010"),
    dependentesIr: texto("0"), banco: texto("001"), agencia: texto("1234"), conta: texto("98765-4"),
    competencia: texto("01.03.2026"), dataPagamento: texto("20.03.2026"),
  },
  rubricas: [
    { codigo: texto("Q001"), descricao: texto("Salário"), retro: undefined, quantidade: undefined,
      proventos: texto("1.000,00"), descontos: undefined },
    { codigo: texto("Q900"), descricao: texto("Imposto de renda"), retro: undefined, quantidade: undefined,
      proventos: undefined, descontos: texto("100,00") },
  ],
  totais: { proventos: texto("1.000,00"), descontos: texto("100,00") },
  previsoes: { proximoAdiantamento: undefined, remuneracaoContratual: texto("1.000,00"), fgtsADepositar: texto("80,00"),
    pagamentoLiquido: texto("900,00") },
  bases: { ir: texto("1.000,00"), inss: texto("1.000,00"), fgts: texto("1.000,00"), associacoes: undefined,
    fapes: undefined },
};

/** Um contracheque inventado, como o estêncil do pagamento do BNDES o extrairia. */
export const CONTRACHEQUE: DadosExtraidosPagamentoBndes = {
  estencilId: "pagamento-bndes",
  confianca: 1,
  resumo: resumo(FISICO),
  fisico: FISICO,
};
