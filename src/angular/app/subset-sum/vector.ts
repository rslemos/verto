import { nonUndefined } from "../util/non-undefined";

// Operações sobre listas de inteiros, coordenada a coordenada. Nenhuma muda as listas que recebe.

export function zero(dimension: number): number[] {
  return Array.from({ length: dimension }, () => 0);
}

export function isZero(v: readonly number[]): boolean {
  return v.every(x => x === 0);
}

export function add(a: readonly number[], b: readonly number[]): number[] {
  checkSameLength(a, b);
  return a.map((x, i) => x + nonUndefined(b[i]));
}

export function subtract(a: readonly number[], b: readonly number[]): number[] {
  checkSameLength(a, b);
  return a.map((x, i) => x - nonUndefined(b[i]));
}

/** `true` se `lower <= v <= upper` em todas as coordenadas. */
export function between(v: readonly number[], lower: readonly number[], upper: readonly number[]): boolean {
  checkSameLength(v, lower);
  checkSameLength(v, upper);
  return v.every((x, i) => nonUndefined(lower[i]) <= x && x <= nonUndefined(upper[i]));
}

/** O maior valor de cada coordenada. */
export function max(a: readonly number[], b: readonly number[]): number[] {
  checkSameLength(a, b);
  return a.map((x, i) => Math.max(x, nonUndefined(b[i])));
}

/** O menor valor de cada coordenada. */
export function min(a: readonly number[], b: readonly number[]): number[] {
  checkSameLength(a, b);
  return a.map((x, i) => Math.min(x, nonUndefined(b[i])));
}

/** A norma do máximo: o maior valor absoluto entre as coordenadas. */
export function maxNorm(v: readonly number[]): number {
  return v.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
}

function checkSameLength(a: readonly number[], b: readonly number[]): void {
  if (a.length !== b.length) throw new Error(`Listas de tamanhos diferentes: ${a.length} e ${b.length}`);
}
