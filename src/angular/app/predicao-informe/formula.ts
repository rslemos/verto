import { primeiraSolucao } from "./busca";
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

/** A fórmula que dá o campo em todos os anos: primeiro com a soma das verbas, depois com o oposto dela. */
export function aprendeFormula(verbas: readonly Verba[], campo: Vetor): Formula | undefined {
  const soma = primeiraSolucao(verbas, campo);
  if (soma !== undefined) return { sinal: 1n, codigos: soma };
  const oposto = primeiraSolucao(verbas, campo.map(x => -x));
  if (oposto !== undefined) return { sinal: -1n, codigos: oposto };
  return undefined;
}
