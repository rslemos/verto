import { subsetSums } from "../subset-sum/subset-sum";

/** Um grupo neutro: verbas que somam zero no ano, pelos códigos em ordem. */
export type GrupoNeutro = readonly string[];

/**
 * Os pares neutros: duas verbas que somam zero num ano. A busca é ano a ano, nos exemplos e nas previsões, e cada par
 * aparece uma vez só. Vem antes o par que, nesta ordem de critérios:
 * 1. zera ou está ausente em mais exemplos;
 * 2. zera em mais exemplos;
 * 3. deixa a menor diferença nos outros exemplos;
 * 4. deixa a menor diferença nas previsões;
 * 5. tem os códigos menores.
 * Verbas: o total pago de cada código, num ano.
 */
export function paresNeutros(
  exemplos: readonly ReadonlyMap<string, bigint>[], previsoes: readonly ReadonlyMap<string, bigint>[],
): GrupoNeutro[] {
  const pares = new Map<string, GrupoNeutro>();
  for (const verbas of [...exemplos, ...previsoes]) {
    const vetores = new Map([...verbas].map(([codigo, valor]) => [codigo, [valor]]));
    for (const par of subsetSums(vetores, [0n], { maxTerms: 2 })) {
      // o subconjunto vazio também soma zero, e não é um par
      if (par.length === 0) continue;
      const ordenado = [...par].sort();
      pares.set(ordenado.join(" + "), ordenado);
    }
  }
  return [...pares]
    .map(([chave, par]) => ({ chave, par, exemplos: neutralidade(par, exemplos), previsoes: neutralidade(par, previsoes) }))
    .sort(({ exemplos: a, ...pa }, { exemplos: b, ...pb }) =>
      b.zeros + b.ausentes - (a.zeros + a.ausentes)
      || b.zeros - a.zeros
      || Number(a.diferenca - b.diferenca)
      || Number(pa.previsoes.diferenca - pb.previsoes.diferenca)
      || pa.chave.localeCompare(pb.chave))
    .map(({ par }) => par);
}

/**
 * Quão neutro é um grupo: os anos em que soma zero, os anos sem nenhuma verba do grupo, e a soma das diferenças (em
 * módulo) nos outros anos.
 */
function neutralidade(grupo: GrupoNeutro, anos: readonly ReadonlyMap<string, bigint>[]) {
  let zeros = 0;
  let ausentes = 0;
  let diferenca = 0n;
  for (const verbas of anos) {
    if (!grupo.some(codigo => verbas.has(codigo))) {
      ausentes++;
      continue;
    }
    const soma = grupo.reduce((total, codigo) => total + (verbas.get(codigo) ?? 0n), 0n);
    if (soma === 0n) zeros++;
    else diferenca += soma < 0n ? -soma : soma;
  }
  return { zeros, ausentes, diferenca };
}
