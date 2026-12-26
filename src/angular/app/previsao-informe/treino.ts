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

/** As somas de verbas de um campo; `incompleta` quando a busca parou antes de achar todas. */
export interface SomasDoCampo {
  readonly somas: readonly Summation<string>[];
  readonly incompleta: boolean;
}

const NENHUMA: SomasDoCampo = { somas: [], incompleta: false };

// guarda só: na prática, um campo não deve ter tantas somas
const TETO = 50;
// achado no dado real: com quatro exemplos, a busca completa travou a janela por minutos
const ORCAMENTO = 500_000;

function emOrdem(
  { somas, incompleta }: SomasDoCampo, ordem: (a: Summation<string>, b: Summation<string>) => number,
): SomasDoCampo {
  return { somas: [...somas].sort(ordem), incompleta };
}

/**
 * As somas de verbas de cada campo do informe, treinadas nos exemplos: todas as que dão o campo em todos os exemplos,
 * da melhor para a pior; nenhuma no campo que nenhuma soma explica.
 */
export function treina(exemplos: readonly Exemplo[]): Map<CampoDoInforme, SomasDoCampo> {
  const codigos = new Set(exemplos.flatMap(e => [...e.verbas.keys()]));
  const verbas = new Map([...codigos].map(codigo => [
    codigo,
    Vector.of(exemplos.map(e => e.verbas.get(codigo) ?? 0n)),
  ]));
  const presenca = new Map([...codigos].map(codigo => [codigo, exemplos.filter(e => e.verbas.has(codigo)).length]));
  const neutros = neutrosNosExemplos(exemplos);
  return new Map(TODOS_OS_CAMPOS.map(campo => [
    campo,
    exemplos.length === 0 ? NENHUMA : emOrdem(somasDoCampo(verbas, neutros, exemplos, campo), ranking(presenca)),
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
  verbas: ReadonlyMap<string, Vector>, neutros: readonly GrupoNeutro[], exemplos: readonly Exemplo[], campo: CampoDoInforme,
): SomasDoCampo {
  const alvo = exemplos.map(e => e.campos.get(campo));
  // campo não lido em algum exemplo: não há com o que comparar a soma
  if (!alvo.every((valor): valor is bigint => valor !== undefined)) return NENHUMA;
  // campo zerado em todo exemplo: qualquer conjunto de verbas que se anula daria zero, e nenhum explica nada
  if (alvo.every(valor => valor === 0n)) return NENHUMA;
  return treinaCampo(verbas, Vector.of(alvo), neutros);
}

/**
 * As somas de verbas que dão o campo em todos os anos, sem nenhum grupo neutro inteiro: primeiro as do campo, depois as
 * do oposto dele. O desconto entra negativo nos pagamentos, e o campo do informe é positivo: um campo feito de
 * descontos é a soma negativa. Acima do teto, ou no orçamento de nós de cada busca, a busca para.
 * Verbas: o total pago em cada ano, pelo código.
 */
export function treinaCampo(
  verbas: ReadonlyMap<string, Vector>, campo: Vector, neutros: readonly GrupoNeutro[],
): SomasDoCampo {
  const somas: Summation<string>[] = [];
  let incompleta = false;
  for (const [negative, alvo] of [[false, campo], [true, campo.negate()]] as const) {
    const busca = subsetSums(verbas, alvo, { forbidden: neutros, maxNodes: ORCAMENTO });
    let passo = busca.next();
    while (!passo.done) {
      if (somas.length === TETO) return { somas, incompleta: true };
      somas.push(new Summation(negative, passo.value));
      passo = busca.next();
    }
    if (!passo.value) incompleta = true;
  }
  return { somas, incompleta };
}
