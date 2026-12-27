import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { add, between, isZero, max, maxNorm, min, subtract, zero } from "./vector";

describe("operações coordenada a coordenada", () => {
  it("soma e subtrai", () => {
    expect(add([1n, 2n], [10n, -20n])).toEqual([11n, -18n]);
    expect(subtract([1n, 2n], [10n, -20n])).toEqual([-9n, 22n]);
  });

  it("diz se é zero em todas as coordenadas", () => {
    expect(isZero(zero(3))).toBe(true);
    expect(isZero([0n, 1n])).toBe(false);
  });

  it("diz se está entre o piso e o teto em todas as coordenadas", () => {
    expect(between([3n, -5n], [0n, -5n], [3n, 0n])).toBe(true);
    expect(between([4n, -5n], [0n, -5n], [3n, 0n])).toBe(false);
  });

  it("dá o maior e o menor valor de cada coordenada", () => {
    expect(max([1n, -2n], zero(2))).toEqual([1n, 0n]);
    expect(min([1n, -2n], zero(2))).toEqual([0n, -2n]);
  });

  it("dá o maior valor absoluto entre as coordenadas", () => {
    expect(maxNorm([3n, -7n, 5n])).toBe(7n);
  });

  it("recusa listas de tamanhos diferentes", () => {
    expect(() => add([1n, 2n], [1n])).toThrow("Listas de tamanhos diferentes: 2 e 1");
    expect(() => add([1n], [1n, 2n])).toThrow("Listas de tamanhos diferentes: 1 e 2");
    expect(() => between([1n], [1n], [1n, 2n])).toThrow("Listas de tamanhos diferentes: 1 e 2");
  });
});
