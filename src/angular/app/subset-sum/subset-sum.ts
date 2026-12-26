import { Vector } from "./vector";

/**
 * Subset sum multidimensional: o primeiro subconjunto dos itens cuja soma dos vetores dá o alvo em todas as
 * coordenadas ao mesmo tempo; `undefined` se nenhum dá.
 * Busca em profundidade com poda por limites (branch and bound), que para na primeira solução.
 */
export function subsetSum<T>(items: ReadonlyMap<T, Vector>, target: Vector): T[] | undefined {
  const zero = Vector.zero(target.dimension);
  // do item de maior norma para o de menor: as podas valem mais cedo
  const order = [...items]
    .map(([item, v]) => ({ item, v }))
    .filter(({ v }) => !v.isZero())
    .sort((a, b) => compare(b.v.maxNorm(), a.v.maxNorm()));

  // do índice i em diante, o máximo e o mínimo que os itens que restam ainda conseguem somar, coordenada a coordenada
  let u = zero;
  let l = zero;
  const upper: Vector[] = [u];
  const lower: Vector[] = [l];
  for (const { v } of [...order].reverse()) {
    u = u.add(v.max(zero));
    l = l.add(v.min(zero));
    upper.unshift(u);
    lower.unshift(l);
  }

  function search(i: number, rest: Vector, chosen: readonly T[]): T[] | undefined {
    if (rest.isZero()) return [...chosen];
    const next = order[i];
    if (next === undefined) return undefined;
    if (!rest.between(bound(lower, i), bound(upper, i))) return undefined;
    return search(i + 1, rest.subtract(next.v), [...chosen, next.item])
      ?? search(i + 1, rest, chosen);
  }

  return search(0, target, []);
}

function bound(bounds: readonly Vector[], i: number): Vector {
  const b = bounds[i];
  if (b === undefined) throw new Error(`Sem limite para o item ${i}`);
  return b;
}

function compare(a: bigint, b: bigint): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
