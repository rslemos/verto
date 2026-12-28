import type { Orcamento } from "./busca";
import { solucoes } from "./busca";
import type { Verba } from "./busca";
import type { Vetor } from "./vetor";

/**
 * A composição aprendida de um campo do informe: as verbas e o sinal da soma delas. O desconto entra negativo nos
 * pagamentos, e o campo do informe é positivo: um campo feito de descontos (ex.: o imposto retido) tem sinal -1.
 */
export interface Formula {
  readonly sinal: 1n | -1n;
  readonly codigos: readonly string[];
}

/** As fórmulas de um campo e se a busca parou antes do fim (no teto ou sem orçamento): pode haver outras. */
export interface Formulas {
  readonly formulas: readonly Formula[];
  readonly incompleta: boolean;
}

// com 88 verbas, as combinações de até 4 delas são uns poucos milhões
const POUCAS_VERBAS = 4;

/**
 * As fórmulas que dão o campo em todos os anos, no máximo `teto`, da melhor para a pior: as da soma das verbas e as do oposto dela.
 * O ranking:
 * - menos verbas;
 * - no empate, verbas presentes em mais anos (fórmula mais estável);
 * - por fim, a ordem dos códigos, para o ranking não depender da ordem da busca.
 */
export function aprendeFormulas(
  verbas: readonly Verba[],
  campo: Vetor,
  neutros: readonly (readonly string[])[],
  teto: number,
  orcamento: Orcamento,
): Formulas {
  const anos = new Map(verbas.map(verba => [verba.codigo, verba.valores.filter(x => x !== 0n).length]));
  const presenca = (formula: Formula) => formula.codigos.reduce((total, codigo) => total + (anos.get(codigo) ?? 0), 0);
  const chave = (formula: Formula) => [...formula.codigos].sort().join(" ");
  const busca = (maximoDeVerbas: number): Formula[] => [
    // uma além do teto, só para saber se há mais
    ...solucoes(verbas, campo, neutros, maximoDeVerbas, teto + 1, orcamento)
      .map(codigos => ({ sinal: 1n, codigos }) as const),
    // o oposto da soma vazia é a mesma soma vazia: sem isso, o campo zerado ganha duas fórmulas sem verba nenhuma
    ...solucoes(verbas, campo.map(x => -x), neutros, maximoDeVerbas, teto + 1, orcamento)
      .filter(codigos => codigos.length > 0)
      .map(codigos => ({ sinal: -1n, codigos }) as const),
  ];
  // primeiro as fórmulas curtas, que a busca completa demora a achar: ela começa pelas combinações das verbas maiores
  // e pode gastar o orçamento antes de chegar a elas
  const curtas = busca(POUCAS_VERBAS);
  const vistas = new Set(curtas.map(formula => `${formula.sinal} ${chave(formula)}`));
  const longas = busca(Infinity).filter(formula => !vistas.has(`${formula.sinal} ${chave(formula)}`));
  const achadas = [...curtas, ...longas].sort((a, b) =>
    a.codigos.length - b.codigos.length
    || presenca(b) - presenca(a)
    || chave(a).localeCompare(chave(b)));
  return { formulas: achadas.slice(0, teto), incompleta: achadas.length > teto || orcamento.estourou };
}
