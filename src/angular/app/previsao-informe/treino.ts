import { subsetSum } from "../subset-sum/subset-sum";
import { Summation } from "../subset-sum/summation";
import { Vector } from "../subset-sum/vector";

/**
 * A soma de verbas que dá o campo em todos os anos: primeiro com o campo, depois com o oposto dele. O desconto entra
 * negativo nos pagamentos, e o campo do informe é positivo: um campo feito de descontos é a soma negativa.
 * Verbas: o total pago em cada ano, pelo código.
 */
export function treinaCampo(verbas: ReadonlyMap<string, Vector>, campo: Vector): Summation<string> | undefined {
  const positiva = subsetSum(verbas, campo);
  if (positiva !== undefined) return new Summation(false, positiva);
  const negativa = subsetSum(verbas, campo.negate());
  if (negativa !== undefined) return new Summation(true, negativa);
  return undefined;
}
