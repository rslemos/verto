import { nonUndefined } from "../util/non-undefined";
import { add, between, isZero, max, maxNorm, min, subtract, zero } from "./vector";

/**
 * `maxTerms` é o máximo de itens de uma solução.
 * `forbidden` são os grupos de itens que nenhuma solução pode conter inteiros.
 * `onProgress` recebe a fração já percorrida da árvore de busca, de 0 a 1. A fração só cresce, mas aos saltos, porque a
 * poda corta ramos inteiros.
 */
export interface SubsetSumOptions<T> {
  readonly maxTerms?: number;
  readonly forbidden?: readonly (readonly T[])[];
  readonly onProgress?: (fraction: number) => void;
}

/** Só os nós dos primeiros níveis da árvore avisam o progresso: avisar em todos deixaria a busca lenta. */
const PROGRESS_DEPTH = 10;

/**
 * Subset sum multidimensional: os subconjuntos de itens cujos vetores somam o alvo, em todas as coordenadas ao mesmo
 * tempo. Dá um subconjunto de cada vez.
 * Busca em profundidade com poda por limites (branch and bound).
 */
export function* subsetSums<T>(
  items: ReadonlyMap<T, readonly bigint[]>, target: readonly bigint[],
  { maxTerms = Infinity, forbidden = [], onProgress }: SubsetSumOptions<T> = {},
): Generator<T[], void, undefined> {
  const zeros = zero(target.length);
  // valores até este limite: nenhuma soma de itens passa do maior inteiro que o number guarda sem perda
  const limit = BigInt(Number.MAX_SAFE_INTEGER) / BigInt(items.size + 1);
  const toNumbers = (values: readonly bigint[]) => values.map(x => {
    if (x > limit || x < -limit) throw new Error(`Valor grande demais para a busca: ${x}`);
    return Number(x);
  });

  // os itens de maior norma primeiro: a poda acontece mais cedo
  const order = [...items]
    .map(([item, values]) => ({ item, v: toNumbers(values) }))
    .filter(({ v }) => !isZero(v))
    .sort((a, b) => maxNorm(b.v) - maxNorm(a.v));

  // o máximo e o mínimo que os itens do índice i em diante conseguem somar, em cada coordenada. Com maxTerms, os
  // limites poderiam ser mais estreitos, somando só os maxTerms maiores valores. Não compensa: o código fica bem mais
  // obscuro, e a busca de pares neutros não fica mais rápida
  const positives = order.map(({ v }) => max(v, zeros));
  const negatives = order.map(({ v }) => min(v, zeros));
  const upper = [...positives, zeros].map((_, i) => positives.slice(i).reduce(add, zeros));
  const lower = [...negatives, zeros].map((_, i) => negatives.slice(i).reduce(add, zeros));

  const position = new Map(order.map(({ item }, i) => [item, i]));
  // para cada item, os grupos proibidos que terminam nele, sem o próprio item: se o resto do grupo já foi escolhido, o
  // item o completaria. Um grupo com item fora da lista (os de valor zero) nunca se completa
  const completes: (readonly T[])[][] = order.map(() => []);
  for (const group of forbidden) {
    const positions = group.map(item => position.get(item) ?? Infinity);
    const last = Math.max(...positions);
    completes[last]?.push(group.filter((_, k) => positions[k] !== last));
  }

  // a fração da árvore percorrida antes de um nó. A busca tenta cada item primeiro dentro e depois fora: item de fora é
  // ramo já percorrido. O ramo do primeiro item é metade da árvore; o do segundo, um quarto; e assim por diante
  const explored = (i: number, chosen: readonly T[]) => order.slice(0, i)
    .reduce((fraction, { item }, level) => chosen.includes(item) ? fraction : fraction + 2 ** -(level + 1), 0);

  function* search(i: number, rest: readonly number[], chosen: readonly T[]): Generator<T[], void, undefined> {
    if (i <= PROGRESS_DEPTH) onProgress?.(explored(i, chosen));
    const floor = nonUndefined(lower[i], () => `Sem piso para o item ${i}`);
    const ceiling = nonUndefined(upper[i], () => `Sem teto para o item ${i}`);
    if (!between(rest, floor, ceiling)) return;
    const next = order[i];
    // no fim da lista, os dois limites são zero: quem passou pela poda soma o alvo
    if (next === undefined) {
      yield [...chosen];
      return;
    }
    // a solução já tem o máximo de itens: os restantes ficam de fora
    if (chosen.length === maxTerms) {
      if (isZero(rest)) yield [...chosen];
      return;
    }
    // o item que completaria um grupo proibido fica de fora
    if (!completes[i]?.some(others => others.every(item => chosen.includes(item)))) {
      yield* search(i + 1, subtract(rest, next.v), [...chosen, next.item]);
    }
    yield* search(i + 1, rest, chosen);
  }

  yield* search(0, toNumbers(target), []);
  onProgress?.(1);
}
