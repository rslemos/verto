import { Vector } from "./vector";

/**
 * Os limites da busca: `maxTerms`, o máximo de itens de uma solução; `forbidden`, os grupos de itens que nenhuma
 * solução pode conter inteiros; `maxNodes`, o máximo de nós da árvore que a busca visita.
 */
export interface SubsetSumOptions<T> {
  readonly maxTerms?: number;
  readonly forbidden?: readonly (readonly T[])[];
  readonly maxNodes?: number;
}

/**
 * Subset sum multidimensional: os subconjuntos dos itens cuja soma dos vetores dá o alvo em todas as coordenadas ao
 * mesmo tempo, um de cada vez. No fim, `true` se a busca foi até o fim; `false` se parou no máximo de nós.
 * Busca em profundidade com poda por limites (branch and bound).
 */
export function* subsetSums<T>(
  items: ReadonlyMap<T, Vector>, target: Vector,
  { maxTerms = Infinity, forbidden = [], maxNodes = Infinity }: SubsetSumOptions<T> = {},
): Generator<T[], boolean, undefined> {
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

  let nodes = 0;
  function* search(i: number, rest: Vector, chosen: readonly T[]): Generator<T[], void, undefined> {
    if (++nodes > maxNodes) return;
    if (!rest.between(bound(lower, i), bound(upper, i))) return;
    const next = order[i];
    // a solução só conta no fim da lista: antes, ainda faltaria decidir os itens que restam. No fim, os limites valem
    // zero: passar na poda é dar o alvo
    if (next === undefined) {
      yield [...chosen];
      return;
    }
    // no máximo de itens, os que restam ficam de fora
    if (chosen.length === maxTerms) {
      if (rest.isZero()) yield [...chosen];
      return;
    }
    const chosenWithNext = [...chosen, next.item];
    // o item que completaria um grupo proibido não entra: só segue o ramo sem ele
    if (!forbidden.some(group => group.every(item => chosenWithNext.includes(item)))) {
      yield* search(i + 1, rest.subtract(next.v), chosenWithNext);
    }
    yield* search(i + 1, rest, chosen);
  }

  yield* search(0, target, []);
  return nodes <= maxNodes;
}

function bound(bounds: readonly Vector[], i: number): Vector {
  const b = bounds[i];
  if (b === undefined) throw new Error(`Sem limite para o item ${i}`);
  return b;
}

function compare(a: bigint, b: bigint): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
