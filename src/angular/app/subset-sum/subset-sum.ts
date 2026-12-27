import { nonUndefined } from "../util/non-undefined";
import { add, between, isZero, max, maxNorm, min, subtract, zero } from "./vector";

/**
 * Os limites da busca: `maxTerms`, o máximo de itens de uma solução; `forbidden`, os grupos de itens que nenhuma
 * solução pode conter inteiros.
 */
export interface SubsetSumOptions<T> {
  readonly maxTerms?: number;
  readonly forbidden?: readonly (readonly T[])[];
}

/**
 * Subset sum multidimensional: os subconjuntos dos itens cuja soma dos vetores dá o alvo em todas as coordenadas ao
 * mesmo tempo, um de cada vez.
 * Busca em profundidade com poda por limites (branch and bound).
 */
export function* subsetSums<T>(
  items: ReadonlyMap<T, readonly bigint[]>, target: readonly bigint[],
  { maxTerms = Infinity, forbidden = [] }: SubsetSumOptions<T> = {},
): Generator<T[], void, undefined> {
  const zeros = zero(target.length);
  // com este limite, nenhuma soma de itens passa do que o number guarda sem perda: a conta é exata
  const limit = BigInt(Number.MAX_SAFE_INTEGER) / BigInt(items.size + 1);
  const toNumbers = (values: readonly bigint[]) => values.map(x => {
    if (x > limit || x < -limit) throw new Error(`Valor grande demais para a busca: ${x}`);
    return Number(x);
  });

  // do item de maior norma para o de menor: as podas valem mais cedo
  const order = [...items]
    .map(([item, values]) => ({ item, v: toNumbers(values) }))
    .filter(({ v }) => !isZero(v))
    .sort((a, b) => maxNorm(b.v) - maxNorm(a.v));

  // do índice i em diante, o máximo e o mínimo que os itens que restam ainda conseguem somar, coordenada a coordenada
  // com maxTerms, os limites poderiam ser mais estreitos: em cada coordenada, bastaria somar os maxTerms maiores valores,
  // e não todos. Não compensa: o código fica bem mais obscuro, e a busca de pares neutros não fica mais rápida
  const positives = order.map(({ v }) => max(v, zeros));
  const negatives = order.map(({ v }) => min(v, zeros));
  const upper = [...positives, zeros].map((_, i) => positives.slice(i).reduce(add, zeros));
  const lower = [...negatives, zeros].map((_, i) => negatives.slice(i).reduce(add, zeros));

  const position = new Map(order.map(({ item }, i) => [item, i]));
  // de cada item, o resto dos grupos proibidos em que ele é o último: com o resto já escolhido, o item completa o grupo.
  // Um grupo com item fora da lista (o item zero) nunca se completa
  const completes: (readonly T[])[][] = order.map(() => []);
  for (const group of forbidden) {
    const positions = group.map(item => position.get(item) ?? Infinity);
    const last = Math.max(...positions);
    completes[last]?.push(group.filter((_, k) => positions[k] !== last));
  }

  function* search(i: number, rest: readonly number[], chosen: readonly T[]): Generator<T[], void, undefined> {
    const floor = nonUndefined(lower[i], () => `Sem piso para o item ${i}`);
    const ceiling = nonUndefined(upper[i], () => `Sem teto para o item ${i}`);
    if (!between(rest, floor, ceiling)) return;
    const next = order[i];
    // no fim da lista, os limites valem zero: passar na poda é dar o alvo
    if (next === undefined) {
      yield [...chosen];
      return;
    }
    // no máximo de itens, os que restam ficam de fora
    if (chosen.length === maxTerms) {
      if (isZero(rest)) yield [...chosen];
      return;
    }
    // o item que completaria um grupo proibido não entra: só segue o ramo sem ele
    if (!completes[i]?.some(others => others.every(item => chosen.includes(item)))) {
      yield* search(i + 1, subtract(rest, next.v), [...chosen, next.item]);
    }
    yield* search(i + 1, rest, chosen);
  }

  yield* search(0, toNumbers(target), []);
}
