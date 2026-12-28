/**
 * Um valor por ano, em centavos, na mesma ordem de anos em todos os vetores de uma busca.
 * A ordem dos anos não importa: só precisa ser a mesma.
 */
export type Vetor = readonly bigint[];

export function ehZero(v: Vetor): boolean {
  return v.every(x => x === 0n);
}

/** O maior valor absoluto entre os anos. */
export function normaDoMaximo(v: Vetor): bigint {
  return v.reduce((m, x) => {
    const absoluto = x < 0n ? -x : x;
    return absoluto > m ? absoluto : m;
  }, 0n);
}
