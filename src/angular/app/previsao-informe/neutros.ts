import { subsetSums } from "../subset-sum/subset-sum";
import { Vector } from "../subset-sum/vector";

/** Um grupo neutro: verbas que somam zero no ano, pelos códigos em ordem. */
export type GrupoNeutro = readonly string[];

/**
 * Os pares neutros dos anos: duas verbas que somam zero num ano, achados ano a ano nos exemplos e nas previsões; cada
 * par uma vez, do mais neutro ao menos nos exemplos: primeiro o que zera ou falta em mais exemplos; depois o que zera em
 * mais exemplos; depois o de menor diferença nos outros exemplos. No empate, o de menor diferença nas previsões; por
 * fim, pelos códigos.
 * Verbas: o total pago de cada código, num ano.
 */
export function paresNeutros(
  exemplos: readonly ReadonlyMap<string, bigint>[], previsoes: readonly ReadonlyMap<string, bigint>[],
): GrupoNeutro[] {
  const pares = new Map<string, GrupoNeutro>();
  for (const verbas of [...exemplos, ...previsoes]) {
    const vetores = new Map([...verbas].map(([codigo, valor]) => [codigo, Vector.of([valor])]));
    for (const par of subsetSums(vetores, Vector.zero(1), { maxTerms: 2 })) {
      // com o alvo zero, o subconjunto vazio também soma zero, e não diz nada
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
