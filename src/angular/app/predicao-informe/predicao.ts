import { CAMPOS } from "../informe-rendimentos-irpf/campo";
import type { CampoDoInforme } from "../informe-rendimentos-irpf/campo";
import { gruposNeutros } from "./busca";
import { Orcamento } from "./busca";
import type { Verba } from "./busca";
import { aprendeFormulas } from "./formula";
import type { Formula } from "./formula";
import type { Formulas } from "./formula";
import type { SomasDoAno } from "./somas";

/** O papel de um ano, escolhido pelo usuário. */
export type Papel = "ignorar" | "predizer" | "explicar";

// guardas contra a explosão da busca: acima disso, a busca para e o campo avisa que ela ficou incompleta
const TETO_DE_SOLUCOES = 50;
// medido no dado real: dezenas de milhões de nós por segundo; cerca de meio segundo por campo
const NOS_POR_CAMPO = 30_000_000;

// todo campo do informe, de todo leiaute: o campo que não aparece nos anos em Explicar fica sem fórmula
export const TODOS_OS_CAMPOS = Object.keys(CAMPOS) as CampoDoInforme[];

/** Por que um campo ficou sem fórmula. */
export type SemFormula =
  /** nenhum ano está em Explicar */
  | "sem-treino"
  /** nenhum ano em Explicar tem o campo: o leiaute do informe desses anos não o tem, ou o campo não foi lido */
  | "sem-informe"
  /** o campo vale zero em todo ano em Explicar: qualquer conjunto de verbas que se anula daria zero */
  | "zerado"
  /** a busca não achou fórmula que explique os anos de algum treino */
  | "nao-achada";

/** Uma fórmula e os grupos neutros do treino que a achou. */
interface Achada {
  readonly formula: Formula;
  readonly neutros: readonly (readonly string[])[];
}

/** As fórmulas de um campo, se a busca ficou incompleta e, sem fórmula, o porquê. */
interface Aprendizado {
  readonly achadas: readonly Achada[];
  readonly incompleta: boolean;
  readonly semFormula: SemFormula | undefined;
}

const sem = (semFormula: SemFormula): Aprendizado => ({ achadas: [], incompleta: false, semFormula });

/** Um campo num ano que não foi ignorado: o valor do informe, se o ano tem. */
export interface CampoNoAno {
  readonly ano: number;
  readonly papel: Exclude<Papel, "ignorar">;
  readonly informe: bigint | undefined;
}

/** Uma fórmula aprendida e o valor que ela dá ao campo em cada ano que não foi ignorado. */
export interface Solucao {
  readonly formula: Formula;
  readonly calculado: ReadonlyMap<number, bigint>;
  /**
   * O valor de cada verba da fórmula em cada ano calculado, já com o sinal da fórmula: a soma delas é o calculado. O
   * ano em que a verba não aparece fica de fora; zero é a verba que aparece e soma zero.
   */
  readonly parcelas: ReadonlyMap<string, ReadonlyMap<number, bigint>>;
  /** Os anos em Explicar em que a fórmula não dá o informe, do mais recente ao mais antigo. */
  readonly foraDaCurva: readonly number[];
  /** O erro acumulado nos anos fora da curva: a soma de |calculado − informe|, em centavos. */
  readonly erro: bigint;
  /** Os grupos neutros do treino que achou a fórmula: um par pode se anular só nos anos desse treino. */
  readonly neutros: readonly (readonly string[])[];
  /** Os anos a predizer em que o usuário somou hapax à fórmula: o valor ali não é só o da fórmula aprendida. */
  readonly comHapax?: readonly number[];
}

/** Um campo do informe: as soluções aprendidas nos anos em Explicar, da melhor para a pior, e o campo em cada ano. */
export interface CampoPredito {
  readonly campo: CampoDoInforme;
  readonly solucoes: readonly Solucao[];
  /** `true` se a busca parou antes do fim: pode haver outras soluções, ou alguma, se não achou nenhuma. */
  readonly incompleta: boolean;
  /** Sem solução, o porquê. */
  readonly semFormula: SemFormula | undefined;
  readonly anos: readonly CampoNoAno[];
}

/**
 * Aprende as fórmulas de cada campo nos anos em Explicar e aplica cada fórmula em todos os anos que não foram
 * ignorados. Uma verba que só aparece no ano predito fica de fora da conta.
 *
 * Um campo de cada vez: os grupos neutros logo, e cada campo só quando a busca dele termina. Quem chama vê cada campo
 * assim que fica pronto.
 */
export function aprendizado(somas: readonly SomasDoAno[], papeis: ReadonlyMap<number, Papel>): {
  readonly neutros: readonly (readonly string[])[];
  readonly campos: Generator<CampoPredito>;
} {
  const papel = (ano: number) => papeis.get(ano) ?? "ignorar";
  // do mais recente ao mais antigo: as janelas do treino e os anos fora da curva vêm nessa ordem
  const explicar = somas.filter(s => papel(s.ano) === "explicar").sort((a, b) => b.ano - a.ano);
  const { verbas, neutros } = vetores(explicar);
  console.log(`[predição] anos em Explicar: ${explicar.map(s => s.ano).join(", ")}; verbas: ${verbas.length};`
    + ` grupos neutros: ${neutros.map(g => g.join("+")).join(" ")}`);
  const usados = somas.filter(s => papel(s.ano) !== "ignorar");

  function* campos(): Generator<CampoPredito> {
    for (const campo of TODOS_OS_CAMPOS) {
      const inicio = performance.now();
      const { achadas, incompleta, semFormula } = explicar.length === 0 ? sem("sem-treino") : aprende(explicar, campo);
      console.log(`[predição] ${campo}: ${achadas.length} soluções em ${Math.round(performance.now() - inicio)} ms`
        + `${incompleta ? " (INCOMPLETA)" : ""}`);
      yield {
        campo,
        incompleta,
        semFormula,
        solucoes: achadas
          .map(achada => solucao(achada, campo, explicar, usados))
          // a ordem das fórmulas desempata: a de cada treino já vem pelo ranking da busca
          .sort((a, b) => a.foraDaCurva.length - b.foraDaCurva.length
            || (a.erro < b.erro ? -1 : a.erro > b.erro ? 1 : 0)
            || a.formula.codigos.length - b.formula.codigos.length)
          .slice(0, TETO_DE_SOLUCOES),
        anos: somas.flatMap(s => {
          const p = papel(s.ano);
          if (p === "ignorar") return [];
          return [{ ano: s.ano, papel: p, informe: s.campos?.get(campo) }];
        }),
      };
    }
  }
  return { neutros, campos: campos() };
}

/** A fórmula aplicada nos anos usados, com os anos em Explicar que ela não explica e o erro acumulado neles. */
function solucao(
  { formula, neutros }: Achada,
  campo: CampoDoInforme,
  explicar: readonly SomasDoAno[],
  usados: readonly SomasDoAno[],
): Solucao {
  const erros = explicar.flatMap(s => {
    const informe = s.campos?.get(campo);
    if (informe === undefined) return [];
    const diferenca = aplica(formula, s) - informe;
    return diferenca === 0n ? [] : [{ ano: s.ano, erro: diferenca < 0n ? -diferenca : diferenca }];
  });
  // o ano em Explicar sem o campo fica ignorado neste campo: nem explicado, nem predito
  const ausentes = new Set(explicar.filter(s => s.campos?.get(campo) === undefined).map(s => s.ano));
  const calculados = usados.filter(s => !ausentes.has(s.ano));
  return {
    formula,
    calculado: new Map(calculados.map(s => [s.ano, aplica(formula, s)])),
    parcelas: new Map(formula.codigos.map(codigo => [
      codigo,
      new Map(calculados.flatMap(s => {
        const valor = s.verbas.get(codigo);
        return valor === undefined ? [] : [[s.ano, formula.sinal * valor] as const];
      })),
    ])),
    foraDaCurva: erros.map(e => e.ano),
    erro: erros.reduce((total, e) => total + e.erro, 0n),
    neutros,
  };
}

/** As verbas dos anos dados, como vetores na ordem desses anos, e os grupos neutros entre elas. */
function vetores(anos: readonly SomasDoAno[]): { verbas: Verba[]; neutros: (readonly string[])[] } {
  const codigos = [...new Set(anos.flatMap(s => [...s.verbas.keys()]))];
  const verbas = codigos.map(codigo => ({ codigo, valores: anos.map(s => s.verbas.get(codigo) ?? 0n) }));
  return { verbas, neutros: gruposNeutros(verbas) };
}

// com menos anos no treino, quase qualquer alvo tem uma combinação de verbas que bate por acaso
const MINIMO_DE_ANOS = 3;

// medido no dado real (18/12)
const NOS_POR_SEGUNDO = 46_000_000;

/**
 * O pior caso do aprendizado com tantos anos em Explicar: todo treino de todo nível em todo campo, cada um até o fim do
 * orçamento. A poda depende dos valores e não se prevê; na prática, a busca corta quase tudo.
 */
export function piorCaso(explicar: number): { readonly treinos: number; readonly campos: number; readonly ms: number } {
  const anos = Array.from({ length: explicar }, (_, i) => i);
  let quantos = 0;
  for (let fora = 0; explicar > 0 && (fora === 0 || explicar - fora >= MINIMO_DE_ANOS); fora++) {
    quantos += treinos(anos, fora).length;
  }
  const msPorTreino = NOS_POR_CAMPO / NOS_POR_SEGUNDO * 1000;
  return { treinos: quantos, campos: TODOS_OS_CAMPOS.length, ms: quantos * TODOS_OS_CAMPOS.length * msPorTreino };
}

/**
 * As fórmulas de um campo nos anos em Explicar. Sem fórmula para todos os anos, o treino deixa anos de fora, em
 * níveis, e para no primeiro nível que dá fórmula:
 * - até dois anos fora: qualquer ano (um ano ruim no meio);
 * - mais anos fora: só as janelas de anos contíguos (a fórmula mudou no tempo).
 * Cada treino tem ao menos `MINIMO_DE_ANOS` anos. As fórmulas de todos os treinos do nível se juntam, sem repetição.
 */
function aprende(explicar: readonly SomasDoAno[], campo: CampoDoInforme): Aprendizado {
  // o ano sem o campo (ex.: o leiaute do informe daquele ano não o tem) fica fora do treino deste campo
  const anos = explicar.flatMap(somas => {
    if (somas.campos === undefined) throw new Error(`O ano ${somas.ano} está em Explicar sem informe`);
    const alvo = somas.campos.get(campo);
    return alvo === undefined ? [] : [{ somas, alvo }];
  });
  if (anos.length === 0) return sem("sem-informe");
  if (anos.every(ano => ano.alvo === 0n)) return sem("zerado");

  let incompleta = false;
  for (let fora = 0; fora === 0 || anos.length - fora >= MINIMO_DE_ANOS; fora++) {
    const achadas = new Map<string, Achada>();
    for (const treino of treinos(anos, fora)) {
      const { formulas, incompleta: parou, neutros } = aprendeEm(treino.map(ano => ano.somas), treino.map(ano => ano.alvo));
      incompleta ||= parou;
      for (const formula of formulas) {
        const chave = `${formula.sinal} ${[...formula.codigos].sort().join(" ")}`;
        if (!achadas.has(chave)) achadas.set(chave, { formula, neutros });
      }
    }
    // o corte no teto vem depois do ranking, que leva em conta os anos fora da curva
    if (achadas.size > 0) {
      return { achadas: [...achadas.values()], incompleta: incompleta || achadas.size > TETO_DE_SOLUCOES, semFormula: undefined };
    }
  }
  return { achadas: [], incompleta, semFormula: "nao-achada" };
}

/** Os treinos com `fora` anos de fora: até dois anos fora, toda combinação; acima disso, só as janelas contíguas. */
function treinos<T>(anos: readonly T[], fora: number): (readonly T[])[] {
  const sem = (...indices: number[]) => anos.filter((_, i) => !indices.includes(i));
  if (fora === 0) return [anos];
  if (fora === 1) return anos.map((_, a) => sem(a));
  if (fora === 2) return anos.flatMap((_, a) => anos.flatMap((_, b) => b > a ? [sem(a, b)] : []));
  return Array.from({ length: fora + 1 }, (_, inicio) => anos.slice(inicio, inicio + anos.length - fora));
}

/** As fórmulas aprendidas num treino e os grupos neutros desse treino. */
function aprendeEm(anos: readonly SomasDoAno[], alvo: readonly bigint[]): Formulas & { neutros: (readonly string[])[] } {
  const { verbas, neutros } = vetores(anos);
  return { ...aprendeFormulas(verbas, alvo, neutros, TETO_DE_SOLUCOES, new Orcamento(NOS_POR_CAMPO)), neutros };
}

function aplica(formula: Formula, somas: SomasDoAno): bigint {
  return formula.sinal * formula.codigos.reduce((total, codigo) => total + (somas.verbas.get(codigo) ?? 0n), 0n);
}
