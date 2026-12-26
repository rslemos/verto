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
 * As somas de verbas de cada campo do informe, treinadas nos exemplos: todas as que dão o campo em todos os exemplos,
 * da melhor para a pior; nenhuma no campo que nenhuma soma explica.
 */
export function treina(exemplos: readonly Exemplo[]): Map<CampoDoInforme, readonly Summation<string>[]> {
  const codigos = new Set(exemplos.flatMap(e => [...e.verbas.keys()]));
  const verbas = new Map([...codigos].map(codigo => [
    codigo,
    Vector.of(exemplos.map(e => e.verbas.get(codigo) ?? 0n)),
  ]));
  const presenca = new Map([...codigos].map(codigo => [codigo, exemplos.filter(e => e.verbas.has(codigo)).length]));
  return new Map(TODOS_OS_CAMPOS.map(campo => [
    campo,
    exemplos.length === 0 ? [] : somasDoCampo(verbas, exemplos, campo).sort(ranking(presenca)),
  ]));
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
  verbas: ReadonlyMap<string, Vector>, exemplos: readonly Exemplo[], campo: CampoDoInforme,
): Summation<string>[] {
  const alvo = exemplos.map(e => e.campos.get(campo));
  // campo não lido em algum exemplo: não há com o que comparar a soma
  if (!alvo.every((valor): valor is bigint => valor !== undefined)) return [];
  // campo zerado em todo exemplo: qualquer conjunto de verbas que se anula daria zero, e nenhum explica nada
  if (alvo.every(valor => valor === 0n)) return [];
  const inicio = performance.now();
  console.log(`${campo}: buscando em ${verbas.size} verbas e ${exemplos.length} anos`);
  const somas = treinaCampo(verbas, Vector.of(alvo));
  console.log(`${campo}: ${somas.length} somas em ${((performance.now() - inicio) / 1000).toFixed(1)} s`);
  return somas;
}

/**
 * As somas de verbas que dão o campo em todos os anos: primeiro as do campo, depois as do oposto dele. O desconto entra
 * negativo nos pagamentos, e o campo do informe é positivo: um campo feito de descontos é a soma negativa.
 * Verbas: o total pago em cada ano, pelo código.
 */
export function treinaCampo(verbas: ReadonlyMap<string, Vector>, campo: Vector): Summation<string>[] {
  return [
    ...[...subsetSums(verbas, campo)].map(terms => new Summation(false, terms)),
    ...[...subsetSums(verbas, campo.negate())].map(terms => new Summation(true, terms)),
  ];
}
