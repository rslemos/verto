import { subsetSums } from "../subset-sum/subset-sum";

/** Um grupo neutro: verbas que somam zero no ano, pelos códigos em ordem. */
export type GrupoNeutro = readonly string[];

/**
 * Os pares neutros: duas verbas que somam zero num ano. A busca é ano a ano, e cada par aparece uma vez só, na ordem
 * dos códigos.
 * Verbas: o total pago de cada código, num ano.
 */
export function paresNeutros(anos: readonly ReadonlyMap<string, bigint>[]): GrupoNeutro[] {
  const pares = new Map<string, GrupoNeutro>();
  for (const verbas of anos) {
    const vetores = new Map([...verbas].map(([codigo, valor]) => [codigo, [valor]]));
    for (const par of subsetSums(vetores, [0n], { maxTerms: 2 })) {
      // o subconjunto vazio também soma zero, e não é um par
      if (par.length === 0) continue;
      const ordenado = [...par].sort();
      pares.set(ordenado.join(" + "), ordenado);
    }
  }
  return [...pares].sort(([a], [b]) => a.localeCompare(b)).map(([, par]) => par);
}
