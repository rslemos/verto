/**
 * Um valor por ano, em centavos, na mesma ordem de anos em todos os vetores de uma busca.
 * A ordem dos anos não importa: só precisa ser a mesma.
 */
export type Vetor = readonly bigint[];

export function zero(anos: number): Vetor {
  return Array.from({ length: anos }, () => 0n);
}

export function ehZero(v: Vetor): boolean {
  return v.every(x => x === 0n);
}

export function soma(a: Vetor, b: Vetor): Vetor {
  return a.map((x, i) => x + at(b, i));
}

export function subtrai(a: Vetor, b: Vetor): Vetor {
  return a.map((x, i) => x - at(b, i));
}

/** `true` se `piso <= v <= teto` em todos os anos. */
export function entre(piso: Vetor, v: Vetor, teto: Vetor): boolean {
  return v.every((x, i) => at(piso, i) <= x && x <= at(teto, i));
}

/** O maior valor de cada ano. */
export function supremo(a: Vetor, b: Vetor): Vetor {
  return a.map((x, i) => maior(x, at(b, i)));
}

/** O menor valor de cada ano. */
export function infimo(a: Vetor, b: Vetor): Vetor {
  return a.map((x, i) => menor(x, at(b, i)));
}

/** O maior valor absoluto entre os anos. */
export function normaDoMaximo(v: Vetor): bigint {
  return v.reduce((m, x) => maior(m, x < 0n ? -x : x), 0n);
}

function at(v: Vetor, i: number): bigint {
  const x = v[i];
  if (x === undefined) throw new Error(`Vetores de tamanhos diferentes: falta o ano ${i}`);
  return x;
}

function maior(a: bigint, b: bigint): bigint {
  return a > b ? a : b;
}

function menor(a: bigint, b: bigint): bigint {
  return a < b ? a : b;
}
