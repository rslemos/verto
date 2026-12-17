/** Uma soma: os termos e, em `negative`, se o resultado troca de sinal. */
export interface Summation<T> {
  readonly negative: boolean;
  readonly terms: readonly T[];
}
