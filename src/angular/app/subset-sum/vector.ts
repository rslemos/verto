import { nonUndefined } from "../util/non-undefined";

// Operações sobre listas de inteiros, coordenada a coordenada. Nenhuma muda as listas que recebe.

export function zero(dimension: number): bigint[] {
  return Array.from({ length: dimension }, () => 0n);
}

export function isZero(v: readonly bigint[]): boolean {
  return v.every(x => x === 0n);
}

export function add(a: readonly bigint[], b: readonly bigint[]): bigint[] {
  checkSameLength(a, b);
  return a.map((x, i) => x + nonUndefined(b[i]));
}

export function subtract(a: readonly bigint[], b: readonly bigint[]): bigint[] {
  checkSameLength(a, b);
  return a.map((x, i) => x - nonUndefined(b[i]));
}

/** `true` se `lower <= v <= upper` em todas as coordenadas. */
export function between(v: readonly bigint[], lower: readonly bigint[], upper: readonly bigint[]): boolean {
  checkSameLength(v, lower);
  checkSameLength(v, upper);
  return v.every((x, i) => nonUndefined(lower[i]) <= x && x <= nonUndefined(upper[i]));
}

/** O maior valor de cada coordenada. */
export function max(a: readonly bigint[], b: readonly bigint[]): bigint[] {
  checkSameLength(a, b);
  return a.map((x, i) => {
    const y = nonUndefined(b[i]);
    return x > y ? x : y;
  });
}

/** O menor valor de cada coordenada. */
export function min(a: readonly bigint[], b: readonly bigint[]): bigint[] {
  checkSameLength(a, b);
  return a.map((x, i) => {
    const y = nonUndefined(b[i]);
    return x < y ? x : y;
  });
}

/** A norma do máximo: o maior valor absoluto entre as coordenadas. */
export function maxNorm(v: readonly bigint[]): bigint {
  return v.reduce((m, x) => {
    const abs = x < 0n ? -x : x;
    return abs > m ? abs : m;
  }, 0n);
}

function checkSameLength(a: readonly bigint[], b: readonly bigint[]): void {
  if (a.length !== b.length) throw new Error(`Listas de tamanhos diferentes: ${a.length} e ${b.length}`);
}
