import { ehZero } from "./vetor";
import { normaDoMaximo } from "./vetor";
import type { Vetor } from "./vetor";

/** Uma verba dos pagamentos: o código e o total pago em cada ano. */
export interface Verba {
  readonly codigo: string;
  readonly valores: Vetor;
}

/**
 * Quanto trabalho a busca ainda pode fazer, em nós da árvore. Com poucos anos, a poda corta pouco, e a árvore inteira
 * pode levar horas: a busca para quando o orçamento acaba.
 */
export class Orcamento {
  private resta: number;
  private estouro = false;
  /** Nós gastos até agora (diagnóstico). */
  gastos = 0;

  constructor(nos: number) {
    this.resta = nos;
  }

  /** `true` se a busca pediu mais nós do que o orçamento dava: ela parou antes do fim. */
  get estourou(): boolean {
    return this.estouro;
  }

  /** Gasta um nó; `false` se o orçamento acabou. */
  gasta(): boolean {
    if (this.resta === 0) {
      this.estouro = true;
      return false;
    }
    this.resta--;
    this.gastos++;
    return true;
  }
}

/**
 * Os grupos neutros: os pares de verbas opostas em todos os anos (ex.: uma verba e o seu estorno). Só pares, como no
 * protótipo em Python: a busca de grupos maiores percorre uma árvore inteira e, com poucos anos, não termina.
 */
export function gruposNeutros(verbas: readonly Verba[]): (readonly string[])[] {
  const naoZeradas = verbas.filter(verba => !ehZero(verba.valores));
  return naoZeradas.flatMap((a, i) => naoZeradas.slice(i + 1)
    .filter(b => a.valores.every((x, ano) => x === -(b.valores[ano] ?? 0n)))
    .map(b => [a.codigo, b.codigo]));
}

/**
 * Todos os conjuntos de verbas cuja soma bate com o alvo em todos os anos ao mesmo tempo, salvo os que contêm um
 * grupo neutro inteiro: somar o grupo inteiro não muda nada e só multiplica respostas. Uma parte do grupo vale.
 * Só entram soluções de até `maximoDeVerbas` verbas. A busca para ao achar `limite` soluções ou quando o orçamento
 * acaba.
 *
 * Por dentro, os centavos viram `number` (exatos até 2^53) e a busca altera os mesmos vetores na ida e na volta,
 * sem criar nada a cada nó: é o laço que roda milhões de vezes.
 */
export function solucoes(
  verbas: readonly Verba[],
  alvo: Vetor,
  neutros: readonly (readonly string[])[],
  maximoDeVerbas: number,
  limite: number,
  orcamento: Orcamento,
): (readonly string[])[] {
  const anos = alvo.length;
  // da verba de maior valor para a de menor: as podas valem mais cedo
  const ordem = verbas
    .filter(verba => !ehZero(verba.valores))
    .sort((a, b) => compara(normaDoMaximo(b.valores), normaDoMaximo(a.valores)));
  const n = ordem.length;
  const valores = ordem.map(verba => Float64Array.from(verba.valores, centavos));

  // do índice i em diante, o máximo e o mínimo que as verbas que restam ainda conseguem somar, ano a ano
  const teto = Array.from({ length: n + 1 }, () => new Float64Array(anos));
  const piso = Array.from({ length: n + 1 }, () => new Float64Array(anos));
  for (let i = n - 1; i >= 0; i--) {
    const v = valores[i] ?? new Float64Array(anos);
    for (let y = 0; y < anos; y++) {
      const x = v[y] ?? 0;
      (teto[i] ?? [])[y] = (teto[i + 1]?.[y] ?? 0) + Math.max(x, 0);
      (piso[i] ?? [])[y] = (piso[i + 1]?.[y] ?? 0) + Math.min(x, 0);
    }
  }
  if (!piso.every(p => p.every(x => Number.isSafeInteger(x))) || !teto.every(t => t.every(Number.isSafeInteger))) {
    throw new Error("Soma das verbas grande demais para a busca");
  }

  // os grupos de cada verba e quantas verbas de cada grupo ainda faltam escolher
  const posicao = new Map(ordem.map((verba, i) => [verba.codigo, i]));
  const gruposDa: number[][] = ordem.map(() => []);
  const faltamNoGrupo = neutros.map(grupo => grupo.length);
  neutros.forEach((grupo, g) => grupo.forEach(codigo => {
    const i = posicao.get(codigo);
    if (i !== undefined) gruposDa[i]?.push(g);
    // verba zerada não entra na busca: o grupo nunca fica inteiro
    else faltamNoGrupo[g] = Infinity;
  }));
  const completaGrupo = (i: number) => (gruposDa[i] ?? []).some(g => faltamNoGrupo[g] === 1);
  const marca = (i: number, delta: number) => {
    for (const g of gruposDa[i] ?? []) faltamNoGrupo[g] = (faltamNoGrupo[g] ?? 0) + delta;
  };

  const falta = Float64Array.from(alvo, centavos);
  const escolhidas: number[] = [];
  const achadas: (readonly string[])[] = [];
  function busca(i: number): void {
    if (achadas.length === limite || !orcamento.gasta()) return;
    // depois da última verba, piso e teto são zero: só passa a falta zerada
    const p = piso[i] ?? [];
    const t = teto[i] ?? [];
    for (let y = 0; y < anos; y++) {
      const x = falta[y] ?? 0;
      if (x < (p[y] ?? 0) || x > (t[y] ?? 0)) return;
    }
    // sem lugar para mais verbas, as que restam não entram: a falta tem que estar zerada já
    if (i === n || escolhidas.length === maximoDeVerbas) {
      if (falta.every(x => x === 0)) achadas.push(escolhidas.map(k => ordem[k]?.codigo ?? ""));
      return;
    }
    const v = valores[i] ?? new Float64Array(anos);
    if (!completaGrupo(i)) {
      for (let y = 0; y < anos; y++) falta[y] = (falta[y] ?? 0) - (v[y] ?? 0);
      marca(i, -1);
      escolhidas.push(i);
      busca(i + 1);
      escolhidas.pop();
      marca(i, +1);
      for (let y = 0; y < anos; y++) falta[y] = (falta[y] ?? 0) + (v[y] ?? 0);
    }
    busca(i + 1);
  }

  busca(0);
  return achadas;
}

function centavos(x: bigint): number {
  const n = Number(x);
  if (!Number.isSafeInteger(n)) throw new Error(`Valor grande demais para a busca: ${x}`);
  return n;
}

function compara(a: bigint, b: bigint): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
