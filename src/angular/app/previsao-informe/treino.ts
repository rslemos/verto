import { CAMPOS } from "../informe-rendimentos-irpf/campo";
import type { CampoDoInforme } from "../informe-rendimentos-irpf/campo";
import { subsetSums } from "../subset-sum/subset-sum";
import { Summation } from "../subset-sum/summation";
import { paresNeutros } from "./neutros";
import type { GrupoNeutro } from "./neutros";

// todo campo do informe, de todo leiaute: o campo que não aparece nos exemplos fica sem soma
export const TODOS_OS_CAMPOS = Object.keys(CAMPOS) as CampoDoInforme[];

/** Um ano de treino: o valor de cada verba, pelo código, e o de cada campo do informe, em centavos. */
export interface Exemplo {
  readonly verbas: ReadonlyMap<string, bigint>;
  readonly campos: ReadonlyMap<string, bigint>;
}

/**
 * As somas de verbas de cada campo do informe, treinadas nos exemplos, um campo de cada vez: todas as que dão o campo em
 * todos os exemplos, da melhor para a pior; nenhuma no campo que nenhuma soma explica.
 */
export function* treina(
  exemplos: readonly Exemplo[],
): Generator<readonly [CampoDoInforme, readonly Summation<string>[]], void, undefined> {
  const codigos = new Set(exemplos.flatMap(e => [...e.verbas.keys()]));
  const verbas = new Map([...codigos].map(codigo => [
    codigo,
    exemplos.map(e => e.verbas.get(codigo) ?? 0n),
  ]));
  const presenca = new Map([...codigos].map(codigo => [codigo, exemplos.filter(e => e.verbas.has(codigo)).length]));
  const neutros = neutrosNosExemplos(exemplos);
  for (const campo of TODOS_OS_CAMPOS) {
    yield [campo, exemplos.length === 0 ? [] : somasDoCampo(verbas, neutros, exemplos, campo).sort(ranking(presenca))];
  }
}

/**
 * Os pares neutros em todos os exemplos: somam zero em cada um (no exemplo sem nenhuma das duas verbas, também). Uma
 * soma que leve um desses pares inteiro somaria zero a mais, e não explicaria nada além da soma sem o par.
 */
function neutrosNosExemplos(exemplos: readonly Exemplo[]): GrupoNeutro[] {
  const soma = (par: GrupoNeutro, e: Exemplo) => par.reduce((total, codigo) => total + (e.verbas.get(codigo) ?? 0n), 0n);
  return paresNeutros(exemplos.map(e => e.verbas), []).filter(par => exemplos.every(e => soma(par, e) === 0n));
}

/**
 * A melhor soma primeiro: a de menos verbas; no empate, a de verbas presentes em mais exemplos (mais estável); por fim,
 * a ordem dos códigos, para o ranking não depender da ordem da busca.
 */
function ranking(presenca: ReadonlyMap<string, number>): (a: Summation<string>, b: Summation<string>) => number {
  const estabilidade = (soma: Summation<string>) => soma.terms.reduce((total, codigo) => total + (presenca.get(codigo) ?? 0), 0);
  const chave = (soma: Summation<string>) => (soma.negative ? "−" : "") + [...soma.terms].sort().join(" + ");
  return (a, b) => a.terms.length - b.terms.length
    || estabilidade(b) - estabilidade(a)
    || chave(a).localeCompare(chave(b));
}

function somasDoCampo(
  verbas: ReadonlyMap<string, readonly bigint[]>, neutros: readonly GrupoNeutro[], exemplos: readonly Exemplo[],
  campo: CampoDoInforme,
): Summation<string>[] {
  const alvo = exemplos.map(e => e.campos.get(campo));
  // campo não lido em algum exemplo: não há com o que comparar a soma
  if (!alvo.every(valor => valor !== undefined)) return [];
  // campo zerado em todo exemplo: qualquer conjunto de verbas que se anula daria zero, e nenhum explica nada
  if (alvo.every(valor => valor === 0n)) return [];
  return treinaCampo(verbas, alvo, neutros);
}

/**
 * As somas de verbas que dão o campo em todos os anos, sem nenhum grupo neutro inteiro: primeiro as do campo, depois as
 * do oposto dele. O desconto entra negativo nos pagamentos, e o campo do informe é positivo: um campo feito de
 * descontos é a soma negativa.
 * Verbas: o total pago em cada ano, pelo código.
 */
export function treinaCampo(
  verbas: ReadonlyMap<string, readonly bigint[]>, campo: readonly bigint[], neutros: readonly GrupoNeutro[],
): Summation<string>[] {
  return [
    ...[...subsetSums(verbas, campo, { forbidden: neutros })].map(terms => new Summation(false, terms)),
    ...[...subsetSums(verbas, campo.map(valor => -valor), { forbidden: neutros })].map(terms => new Summation(true, terms)),
  ];
}
