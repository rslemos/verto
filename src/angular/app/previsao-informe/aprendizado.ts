import type { Summation } from "../subset-sum/summation";

/** O aprendizado de um campo do informe: as somas de verbas que o explicam, da melhor para a pior, ou nenhuma. */
export type Aprendizado =
  | { readonly tipo: "aprendido"; readonly somas: readonly [Summation<string>, ...Summation<string>[]] }
  | { readonly tipo: "sem-formula" };
