import { nonUndefined } from "../util/non-undefined";
import { add, between, isZero, max, maxNorm, min, subtract, zero } from "./vector";

/**
 * Subset sum multidimensional: o primeiro subconjunto dos itens cuja soma dos vetores dá o alvo em todas as
 * coordenadas ao mesmo tempo; `undefined` se nenhum dá.
 * Busca em profundidade com poda por limites (branch and bound), que para na primeira solução.
 */
export function subsetSum<T>(items: ReadonlyMap<T, readonly bigint[]>, target: readonly bigint[]): T[] | undefined {
  const zeros = zero(target.length);
  // do item de maior norma para o de menor: as podas valem mais cedo
  const order = [...items]
    .map(([item, v]) => ({ item, v }))
    .filter(({ v }) => !isZero(v))
    .sort((a, b) => compare(maxNorm(b.v), maxNorm(a.v)));

  // do índice i em diante, o máximo e o mínimo que os itens que restam ainda conseguem somar, coordenada a coordenada
  const positives = order.map(({ v }) => max(v, zeros));
  const negatives = order.map(({ v }) => min(v, zeros));
  const upper = [...positives, zeros].map((_, i) => positives.slice(i).reduce(add, zeros));
  const lower = [...negatives, zeros].map((_, i) => negatives.slice(i).reduce(add, zeros));

  function search(i: number, rest: readonly bigint[], chosen: readonly T[]): T[] | undefined {
    const floor = nonUndefined(lower[i], () => `Sem piso para o item ${i}`);
    const ceiling = nonUndefined(upper[i], () => `Sem teto para o item ${i}`);
    if (!between(rest, floor, ceiling)) return undefined;
    const next = order[i];
    // no fim da lista, os limites valem zero: passar na poda é dar o alvo
    if (next === undefined) return [...chosen];
    return search(i + 1, subtract(rest, next.v), [...chosen, next.item])
      ?? search(i + 1, rest, chosen);
  }

  return search(0, target, []);
}

function compare(a: bigint, b: bigint): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
