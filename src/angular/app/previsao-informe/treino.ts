import { CAMPOS } from "../informe-rendimentos-irpf/campo";
import type { CampoDoInforme } from "../informe-rendimentos-irpf/campo";
import { subsetSums } from "../subset-sum/subset-sum";
import type { Summation } from "../subset-sum/summation";

// os campos de todos os leiautes do informe: o campo que não aparece nos exemplos fica sem soma
const TODOS_OS_CAMPOS = Object.keys(CAMPOS) as CampoDoInforme[];

/** Um ano de treino: o valor de cada verba, pelo código, e o de cada campo do informe, em centavos. */
export interface Exemplo {
  readonly verbas: ReadonlyMap<string, bigint>;
  readonly campos: ReadonlyMap<string, bigint>;
}

/**
 * As somas de verbas de cada campo do informe: todas as que dão o campo em todos os exemplos. Campo sem soma: lista
 * vazia.
 */
export function treina(exemplos: readonly Exemplo[]): Map<CampoDoInforme, readonly Summation<string>[]> {
  const codigos = new Set(exemplos.flatMap(e => [...e.verbas.keys()]));
  const verbas = new Map([...codigos].map(codigo => [
    codigo,
    exemplos.map(e => e.verbas.get(codigo) ?? 0n),
  ]));
  return new Map(TODOS_OS_CAMPOS.map(campo => [
    campo,
    exemplos.length === 0 ? [] : somasDoCampo(verbas, exemplos, campo),
  ]));
}

function somasDoCampo(
  verbas: ReadonlyMap<string, readonly bigint[]>, exemplos: readonly Exemplo[], campo: CampoDoInforme,
): Summation<string>[] {
  const alvo = exemplos.map(e => e.campos.get(campo));
  // campo ausente em algum exemplo: falta o valor para comparar
  if (!alvo.every(valor => valor !== undefined)) return [];
  // campo zerado em todo exemplo: qualquer conjunto de verbas que se anulam daria zero, sem explicar o campo
  if (alvo.every(valor => valor === 0n)) return [];
  return treinaCampo(verbas, alvo);
}

/**
 * As somas de verbas que dão o campo em todos os anos: primeiro as positivas, depois as negativas. Desconto é negativo
 * nos pagamentos, e o campo do informe é positivo: um campo feito de descontos pede a soma negativa.
 * Verbas: o total pago em cada ano, pelo código.
 */
export function treinaCampo(
  verbas: ReadonlyMap<string, readonly bigint[]>, campo: readonly bigint[],
): Summation<string>[] {
  return [
    ...[...subsetSums(verbas, campo)].map(terms => ({ negative: false, terms })),
    ...[...subsetSums(verbas, campo.map(valor => -valor))].map(terms => ({ negative: true, terms })),
  ];
}
