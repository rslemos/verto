import { CAMPOS } from "../informe-rendimentos-irpf/campo";
import type { CampoDoInforme } from "../informe-rendimentos-irpf/campo";
import { subsetSums } from "../subset-sum/subset-sum";
import { Summation } from "../subset-sum/summation";
import { Vector } from "../subset-sum/vector";
import { paresNeutros } from "./neutros";
import type { GrupoNeutro } from "./neutros";

// todo campo do informe, de todo leiaute: o campo que não aparece nos exemplos fica sem soma
const TODOS_OS_CAMPOS = Object.keys(CAMPOS) as CampoDoInforme[];

/** Um ano de treino: o valor de cada verba, pelo código, e o de cada campo do informe, em centavos. */
export interface Exemplo {
  readonly verbas: ReadonlyMap<string, bigint>;
  readonly campos: ReadonlyMap<string, bigint>;
}

/**
 * As somas de verbas de cada campo do informe, treinadas nos exemplos: todas as que dão o campo em todos os exemplos;
 * nenhuma no campo que nenhuma soma explica.
 */
export function treina(exemplos: readonly Exemplo[]): Map<CampoDoInforme, readonly Summation<string>[]> {
  const codigos = new Set(exemplos.flatMap(e => [...e.verbas.keys()]));
  const verbas = new Map([...codigos].map(codigo => [
    codigo,
    Vector.of(exemplos.map(e => e.verbas.get(codigo) ?? 0n)),
  ]));
  const neutros = neutrosNosExemplos(exemplos);
  return new Map(TODOS_OS_CAMPOS.map(campo => [
    campo,
    exemplos.length === 0 ? [] : somasDoCampo(verbas, neutros, exemplos, campo),
  ]));
}

/**
 * Os pares neutros em todos os exemplos: somam zero em cada um (no exemplo sem nenhuma das duas verbas, também). Uma
 * soma que leve um desses pares inteiro somaria zero a mais, e não explicaria nada além da soma sem o par.
 */
function neutrosNosExemplos(exemplos: readonly Exemplo[]): GrupoNeutro[] {
  const soma = (par: GrupoNeutro, e: Exemplo) => par.reduce((total, codigo) => total + (e.verbas.get(codigo) ?? 0n), 0n);
  return paresNeutros(exemplos.map(e => e.verbas), []).filter(par => exemplos.every(e => soma(par, e) === 0n));
}

function somasDoCampo(
  verbas: ReadonlyMap<string, Vector>, neutros: readonly GrupoNeutro[], exemplos: readonly Exemplo[], campo: CampoDoInforme,
): Summation<string>[] {
  const alvo = exemplos.map(e => e.campos.get(campo));
  // campo não lido em algum exemplo: não há com o que comparar a soma
  if (!alvo.every((valor): valor is bigint => valor !== undefined)) return [];
  // campo zerado em todo exemplo: qualquer conjunto de verbas que se anula daria zero, e nenhum explica nada
  if (alvo.every(valor => valor === 0n)) return [];
  return treinaCampo(verbas, Vector.of(alvo), neutros);
}

/**
 * As somas de verbas que dão o campo em todos os anos, sem nenhum grupo neutro inteiro: primeiro as do campo, depois as
 * do oposto dele. O desconto entra negativo nos pagamentos, e o campo do informe é positivo: um campo feito de
 * descontos é a soma negativa.
 * Verbas: o total pago em cada ano, pelo código.
 */
export function treinaCampo(
  verbas: ReadonlyMap<string, Vector>, campo: Vector, neutros: readonly GrupoNeutro[],
): Summation<string>[] {
  return [
    ...[...subsetSums(verbas, campo, { forbidden: neutros })].map(terms => new Summation(false, terms)),
    ...[...subsetSums(verbas, campo.negate(), { forbidden: neutros })].map(terms => new Summation(true, terms)),
  ];
}
