import { subsetSums } from "../subset-sum/subset-sum";
import { Vector } from "../subset-sum/vector";

/** Um grupo neutro: verbas que somam zero no ano, pelos códigos em ordem. */
export type GrupoNeutro = readonly string[];

/**
 * Os pares neutros dos anos: duas verbas que somam zero num ano, achados ano a ano; cada par uma vez, em ordem.
 * Verbas: o total pago de cada código, num ano.
 */
export function paresNeutros(anos: readonly ReadonlyMap<string, bigint>[]): GrupoNeutro[] {
  const pares = new Map<string, GrupoNeutro>();
  for (const verbas of anos) {
    const vetores = new Map([...verbas].map(([codigo, valor]) => [codigo, Vector.of([valor])]));
    for (const par of subsetSums(vetores, Vector.zero(1), { maxTerms: 2 })) {
      // com o alvo zero, o subconjunto vazio também soma zero, e não diz nada
      if (par.length === 0) continue;
      const ordenado = [...par].sort();
      pares.set(ordenado.join(" + "), ordenado);
    }
  }
  return [...pares].sort(([a], [b]) => a.localeCompare(b)).map(([, par]) => par);
}
