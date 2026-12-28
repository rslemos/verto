import type { Formula } from "./formula";
import type { CampoPredito } from "./predicao";

/**
 * A identidade de uma solução entre dois aprendizados: o conjunto de verbas, com o sinal. O índice não serve: a ordem
 * das soluções muda quando os papéis dos anos mudam.
 */
export function identidade({ sinal, codigos }: Formula): string {
  return `${sinal} ${[...codigos].sort().join(" ")}`;
}

/** O que o usuário via num campo antes de aprender de novo: a melhor solução e a escolhida por ele, se escolheu. */
export interface Visto {
  readonly melhor: string | undefined;
  readonly escolhida: string | undefined;
}

/** O que mudou num campo depois de aprender de novo. */
export type Aviso =
  /** sem escolha do usuário: a melhor solução agora é outra */
  | "mudou"
  /** a escolha do usuário segue valendo, mas a melhor solução agora é outra */
  | "ha-melhor"
  /** a solução escolhida pelo usuário não está entre as novas */
  | "deixou-de-valer";

/** Compara o campo aprendido de novo com o que o usuário via antes. Sem nada visto antes, nada a avisar. */
export function aviso(campo: CampoPredito, visto: Visto | undefined): Aviso | undefined {
  if (visto === undefined) return undefined;
  const chaves = campo.solucoes.map(s => identidade(s.formula));
  const mudou = chaves[0] !== visto.melhor;
  if (visto.escolhida === undefined) return mudou ? "mudou" : undefined;
  const indice = chaves.indexOf(visto.escolhida);
  if (indice < 0) return "deixou-de-valer";
  return mudou && indice !== 0 ? "ha-melhor" : undefined;
}
