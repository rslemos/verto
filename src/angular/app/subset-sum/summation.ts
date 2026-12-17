/** Uma soma: os termos e, em `negative`, se o resultado troca de sinal. */
export interface Summation<T> {
  readonly negative: boolean;
  readonly terms: readonly T[];
}

/** O valor da soma, dado o valor de cada termo. */
export function evaluate<T>({ negative, terms }: Summation<T>, value: (term: T) => bigint): bigint {
  const total = terms.reduce((soma, term) => soma + value(term), 0n);
  return negative ? -total : total;
}
