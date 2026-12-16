import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ehZero } from "./vetor";
import { entre } from "./vetor";
import { infimo } from "./vetor";
import { normaDoMaximo } from "./vetor";
import { soma } from "./vetor";
import { subtrai } from "./vetor";
import { supremo } from "./vetor";
import { zero } from "./vetor";

describe("Vetor", () => {
  it("soma e subtrai ano a ano", () => {
    expect(soma([1n, 2n], [10n, -20n])).toEqual([11n, -18n]);
    expect(subtrai([1n, 2n], [10n, -20n])).toEqual([-9n, 22n]);
  });

  it("diz se é zero em todos os anos", () => {
    expect(ehZero(zero(3))).toBe(true);
    expect(ehZero([0n, 1n])).toBe(false);
  });

  it("diz se o vetor está entre o piso e o teto em todos os anos", () => {
    expect(entre([0n, -5n], [3n, -5n], [3n, 0n])).toBe(true);
    expect(entre([0n, -5n], [4n, -5n], [3n, 0n])).toBe(false);
  });

  it("dá o maior e o menor valor de cada ano", () => {
    expect(supremo([1n, -2n], [0n, 0n])).toEqual([1n, 0n]);
    expect(infimo([1n, -2n], [0n, 0n])).toEqual([0n, -2n]);
  });

  it("dá o maior valor absoluto entre os anos", () => {
    expect(normaDoMaximo([3n, -7n, 5n])).toBe(7n);
  });

  it("recusa vetores de tamanhos diferentes", () => {
    expect(() => soma([1n, 2n], [1n])).toThrow("Vetores de tamanhos diferentes: falta o ano 1");
  });
});
