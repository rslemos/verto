import { ehZero } from "./vetor";
import { entre } from "./vetor";
import { infimo } from "./vetor";
import { normaDoMaximo } from "./vetor";
import { soma } from "./vetor";
import { subtrai } from "./vetor";
import { supremo } from "./vetor";
import type { Vetor } from "./vetor";
import { zero } from "./vetor";

/** Uma verba dos pagamentos: o código e o total pago em cada ano. */
export interface Verba {
  readonly codigo: string;
  readonly valores: Vetor;
}

/**
 * O primeiro conjunto de verbas cuja soma bate com o alvo em todos os anos ao mesmo tempo;
 * `undefined` se nenhum conjunto bate.
 * Para na primeira solução: sem os grupos neutros, a enumeração completa multiplica respostas equivalentes.
 */
export function primeiraSolucao(verbas: readonly Verba[], alvo: Vetor): readonly string[] | undefined {
  const anos = alvo.length;
  // da verba de maior valor para a de menor: as podas valem mais cedo
  const ordem = verbas
    .filter(verba => !ehZero(verba.valores))
    .sort((a, b) => compara(normaDoMaximo(b.valores), normaDoMaximo(a.valores)));

  // do índice i em diante, o máximo e o mínimo que as verbas que restam ainda conseguem somar, ano a ano
  const teto: Vetor[] = [zero(anos)];
  const piso: Vetor[] = [zero(anos)];
  for (const verba of [...ordem].reverse()) {
    teto.unshift(soma(teto[0] ?? zero(anos), supremo(verba.valores, zero(anos))));
    piso.unshift(soma(piso[0] ?? zero(anos), infimo(verba.valores, zero(anos))));
  }

  function busca(i: number, falta: Vetor, escolhidas: readonly string[]): readonly string[] | undefined {
    if (ehZero(falta)) return escolhidas;
    const verba = ordem[i];
    if (verba === undefined) return undefined;
    if (!entre(piso[i] ?? zero(anos), falta, teto[i] ?? zero(anos))) return undefined;
    return busca(i + 1, subtrai(falta, verba.valores), [...escolhidas, verba.codigo])
      ?? busca(i + 1, falta, escolhidas);
  }

  return busca(0, alvo, []);
}

function compara(a: bigint, b: bigint): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
