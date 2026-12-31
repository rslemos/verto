import { nonUndefined } from "../util/non-undefined";
import { add, between, isZero, max, maxNorm, min, subtract, zero } from "./vector";

/**
 * Subset sum multidimensional: os subconjuntos de itens cujos vetores somam o alvo, em todas as coordenadas ao mesmo
 * tempo. Dá um subconjunto de cada vez.
 * Busca em profundidade com poda por limites (branch and bound).
 */
export function* subsetSums<T>(
  items: ReadonlyMap<T, readonly bigint[]>, target: readonly bigint[],
): Generator<T[], void, undefined> {
  const zeros = zero(target.length);
  // os itens de maior norma primeiro: a poda acontece mais cedo
  const order = [...items]
    .map(([item, v]) => ({ item, v }))
    .filter(({ v }) => !isZero(v))
    .sort((a, b) => compare(maxNorm(b.v), maxNorm(a.v)));

  // o máximo e o mínimo que os itens do índice i em diante conseguem somar, em cada coordenada
  const positives = order.map(({ v }) => max(v, zeros));
  const negatives = order.map(({ v }) => min(v, zeros));
  const upper = [...positives, zeros].map((_, i) => positives.slice(i).reduce(add, zeros));
  const lower = [...negatives, zeros].map((_, i) => negatives.slice(i).reduce(add, zeros));

  function* search(i: number, rest: readonly bigint[], chosen: readonly T[]): Generator<T[], void, undefined> {
    const floor = nonUndefined(lower[i], () => `Sem piso para o item ${i}`);
    const ceiling = nonUndefined(upper[i], () => `Sem teto para o item ${i}`);
    if (!between(rest, floor, ceiling)) return;
    const next = order[i];
    // no fim da lista, os dois limites são zero: quem passou pela poda soma o alvo
    if (next === undefined) {
      yield [...chosen];
      return;
    }
    yield* search(i + 1, subtract(rest, next.v), [...chosen, next.item]);
    yield* search(i + 1, rest, chosen);
  }

  yield* search(0, target, []);
}

function compare(a: bigint, b: bigint): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
