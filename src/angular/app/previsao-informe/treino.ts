import type { CampoDoInforme } from "../informe-rendimentos-irpf/campo";
import { subsetSums } from "../subset-sum/subset-sum";
import type { Summation } from "../subset-sum/summation";
import type { Aprendizado } from "./aprendizado";
import { paresNeutros } from "./neutros";
import type { GrupoNeutro } from "./neutros";

/** Um ano de treino: o valor de cada verba, pelo código, e o de cada campo do informe, em centavos. */
export interface Exemplo {
  readonly verbas: ReadonlyMap<string, bigint>;
  readonly campos: ReadonlyMap<string, bigint>;
}

/** O andamento do treino: o sinal das somas procuradas agora e a fração dessa busca já percorrida, de 0 a 1. */
export interface Andamento {
  readonly sinal: "positivo" | "negativo";
  readonly progresso: number;
}

/**
 * O aprendizado de um campo do informe: todas as somas de verbas que dão o campo em todos os exemplos, da melhor para a
 * pior.
 */
export function treina(
  exemplos: readonly Exemplo[], campo: CampoDoInforme, aoAvancar: (andamento: Andamento) => void = () => {},
): Aprendizado {
  const codigos = new Set(exemplos.flatMap(e => [...e.verbas.keys()]));
  const verbas = new Map([...codigos].map(codigo => [
    codigo,
    exemplos.map(e => e.verbas.get(codigo) ?? 0n),
  ]));
  const presenca = new Map([...codigos].map(codigo => [codigo, exemplos.filter(e => e.verbas.has(codigo)).length]));
  const neutros = neutrosNosExemplos(exemplos);
  return aprendizado(exemplos.length === 0 ? []
    : somasDoCampo(verbas, neutros, exemplos, campo, aoAvancar).sort(ranking(presenca)));
}

function aprendizado([melhor, ...outras]: readonly Summation<string>[]): Aprendizado {
  return melhor === undefined ? { tipo: "sem-formula" } : { tipo: "aprendido", somas: [melhor, ...outras] };
}

/**
 * Os pares de verbas que somam zero em todos os exemplos. Um exemplo sem nenhuma das duas verbas também conta como
 * zero. Uma soma dá o mesmo valor com um desses pares ou sem ele.
 */
function neutrosNosExemplos(exemplos: readonly Exemplo[]): GrupoNeutro[] {
  const soma = (par: GrupoNeutro, e: Exemplo) => par.reduce((total, codigo) => total + (e.verbas.get(codigo) ?? 0n), 0n);
  return paresNeutros(exemplos.map(e => e.verbas), []).filter(par => exemplos.every(e => soma(par, e) === 0n));
}

/**
 * A melhor soma primeiro. Critérios, nesta ordem: menos verbas; verbas presentes em mais exemplos, por serem mais
 * estáveis; a ordem dos códigos, para o ranking não depender da ordem da busca.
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
  campo: CampoDoInforme, aoAvancar: (andamento: Andamento) => void,
): Summation<string>[] {
  const alvo = exemplos.map(e => e.campos.get(campo));
  // campo ausente em algum exemplo: falta o valor para comparar
  if (!alvo.every(valor => valor !== undefined)) return [];
  // campo zerado em todo exemplo: qualquer conjunto de verbas que se anulam daria zero, sem explicar o campo
  if (alvo.every(valor => valor === 0n)) return [];
  return treinaCampo(verbas, alvo, neutros, aoAvancar);
}

/**
 * As somas de verbas que dão o campo em todos os anos, sem nenhum grupo neutro inteiro: primeiro as positivas, depois
 * as negativas. Desconto é negativo nos pagamentos, e o campo do informe é positivo: um campo feito de descontos pede a
 * soma negativa.
 * Verbas: o total pago em cada ano, pelo código.
 */
export function treinaCampo(
  verbas: ReadonlyMap<string, readonly bigint[]>, campo: readonly bigint[], neutros: readonly GrupoNeutro[],
  aoAvancar: (andamento: Andamento) => void = () => {},
): Summation<string>[] {
  const oposto = campo.map(valor => -valor);
  const doCampo = subsetSums(verbas, campo, {
    forbidden: neutros, onProgress: progresso => aoAvancar({ sinal: "positivo", progresso }),
  });
  const doOposto = subsetSums(verbas, oposto, {
    forbidden: neutros, onProgress: progresso => aoAvancar({ sinal: "negativo", progresso }),
  });
  return [
    ...[...doCampo].map(terms => ({ negative: false, terms })),
    ...[...doOposto].map(terms => ({ negative: true, terms })),
  ];
}
