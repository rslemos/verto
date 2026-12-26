import { CAMPOS } from "../informe-rendimentos-irpf/campo";
import type { CampoDoInforme } from "../informe-rendimentos-irpf/campo";
import { subsetSums } from "../subset-sum/subset-sum";
import { Summation } from "../subset-sum/summation";
import { Vector } from "../subset-sum/vector";

// todo campo do informe, de todo leiaute: o campo que não aparece nos exemplos fica sem soma
const TODOS_OS_CAMPOS = Object.keys(CAMPOS) as CampoDoInforme[];

/** Um ano de treino: o valor de cada verba, pelo código, e o de cada campo do informe, em centavos. */
export interface Exemplo {
  readonly verbas: ReadonlyMap<string, bigint>;
  readonly campos: ReadonlyMap<string, bigint>;
}

/**
 * A soma de verbas de cada campo do informe, treinada nos exemplos; `undefined` no campo que nenhuma soma explica.
 * Nível 1 do aprendizado: a soma é a primeira solução do subset sum.
 */
export function treina(exemplos: readonly Exemplo[]): Map<CampoDoInforme, Summation<string> | undefined> {
  const codigos = new Set(exemplos.flatMap(e => [...e.verbas.keys()]));
  const verbas = new Map([...codigos].map(codigo => [
    codigo,
    Vector.of(exemplos.map(e => e.verbas.get(codigo) ?? 0n)),
  ]));
  return new Map(TODOS_OS_CAMPOS.map(campo => [
    campo,
    exemplos.length === 0 ? undefined : somaDoCampo(verbas, exemplos, campo),
  ]));
}

function somaDoCampo(
  verbas: ReadonlyMap<string, Vector>, exemplos: readonly Exemplo[], campo: CampoDoInforme,
): Summation<string> | undefined {
  const alvo = exemplos.map(e => e.campos.get(campo));
  // campo não lido em algum exemplo: não há com o que comparar a soma
  if (!alvo.every((valor): valor is bigint => valor !== undefined)) return undefined;
  // campo zerado em todo exemplo: qualquer conjunto de verbas que se anula daria zero, e nenhum explica nada
  if (alvo.every(valor => valor === 0n)) return undefined;
  return treinaCampo(verbas, Vector.of(alvo));
}

/**
 * A soma de verbas que dá o campo em todos os anos: primeiro com o campo, depois com o oposto dele. O desconto entra
 * negativo nos pagamentos, e o campo do informe é positivo: um campo feito de descontos é a soma negativa.
 * Verbas: o total pago em cada ano, pelo código.
 */
export function treinaCampo(verbas: ReadonlyMap<string, Vector>, campo: Vector): Summation<string> | undefined {
  const positiva = subsetSums(verbas, campo).next();
  if (!positiva.done) return new Summation(false, positiva.value);
  const negativa = subsetSums(verbas, campo.negate()).next();
  if (!negativa.done) return new Summation(true, negativa.value);
  return undefined;
}
