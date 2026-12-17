/** Um somatório: os termos a somar e, com `negative`, a soma com o sinal trocado. */
export class Summation<T> {
  constructor(readonly negative: boolean, readonly terms: readonly T[]) {}
}
