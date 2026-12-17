/** Um somatório: os termos a somar e, com `negative`, a soma com o sinal trocado. */
export class Summation<T> {
  constructor(readonly negative: boolean, readonly terms: readonly T[]) {}

  /** O valor da soma, dado o valor de cada termo. */
  evaluate(value: (term: T) => bigint): bigint {
    const total = this.terms.reduce((soma, term) => soma + value(term), 0n);
    return this.negative ? -total : total;
  }
}
