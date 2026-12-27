import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { add, between, isZero, max, maxNorm, min, subtract, zero } from "./vector";

describe("operações coordenada a coordenada", () => {
  it("soma e subtrai", () => {
    expect(add([1, 2], [10, -20])).toEqual([11, -18]);
    expect(subtract([1, 2], [10, -20])).toEqual([-9, 22]);
  });

  it("diz se é zero em todas as coordenadas", () => {
    expect(isZero(zero(3))).toBe(true);
    expect(isZero([0, 1])).toBe(false);
  });

  it("diz se está entre o piso e o teto em todas as coordenadas", () => {
    expect(between([3, -5], [0, -5], [3, 0])).toBe(true);
    expect(between([4, -5], [0, -5], [3, 0])).toBe(false);
  });

  it("dá o maior e o menor valor de cada coordenada", () => {
    expect(max([1, -2], zero(2))).toEqual([1, 0]);
    expect(min([1, -2], zero(2))).toEqual([0, -2]);
  });

  it("dá o maior valor absoluto entre as coordenadas", () => {
    expect(maxNorm([3, -7, 5])).toBe(7);
  });

  it("recusa listas de tamanhos diferentes", () => {
    expect(() => add([1, 2], [1])).toThrow("Listas de tamanhos diferentes: 2 e 1");
    expect(() => add([1], [1, 2])).toThrow("Listas de tamanhos diferentes: 1 e 2");
    expect(() => between([1], [1], [1, 2])).toThrow("Listas de tamanhos diferentes: 1 e 2");
  });
});
