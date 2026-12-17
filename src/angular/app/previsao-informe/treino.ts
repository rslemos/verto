import { subsetSum } from "../subset-sum/subset-sum";
import type { Summation } from "../subset-sum/summation";

/**
 * A soma de verbas que dá o campo em todos os anos: a positiva ou, se não há, a negativa. Desconto é negativo nos
 * pagamentos, e o campo do informe é positivo: um campo feito de descontos pede a soma negativa.
 * Verbas: o total pago em cada ano, pelo código.
 */
export function treinaCampo(
  verbas: ReadonlyMap<string, readonly bigint[]>, campo: readonly bigint[],
): Summation<string> | undefined {
  const positiva = subsetSum(verbas, campo);
  if (positiva !== undefined) return { negative: false, terms: positiva };
  const negativa = subsetSum(verbas, campo.map(valor => -valor));
  if (negativa !== undefined) return { negative: true, terms: negativa };
  return undefined;
}
