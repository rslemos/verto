import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Vector } from "./vector";

const v = (...values: bigint[]) => Vector.of(values);

describe("Vector", () => {
  it("soma e subtrai coordenada a coordenada", () => {
    expect(v(1n, 2n).add(v(10n, -20n))).toEqual(v(11n, -18n));
    expect(v(1n, 2n).subtract(v(10n, -20n))).toEqual(v(-9n, 22n));
  });

  it("troca o sinal de cada coordenada", () => {
    expect(v(1n, -2n).negate()).toEqual(v(-1n, 2n));
  });

  it("diz se é zero em todas as coordenadas", () => {
    expect(Vector.zero(3).isZero()).toBe(true);
    expect(v(0n, 1n).isZero()).toBe(false);
  });

  it("diz se o vetor está entre o piso e o teto em todas as coordenadas", () => {
    expect(v(3n, -5n).between(v(0n, -5n), v(3n, 0n))).toBe(true);
    expect(v(4n, -5n).between(v(0n, -5n), v(3n, 0n))).toBe(false);
  });

  it("dá o maior e o menor valor de cada coordenada", () => {
    expect(v(1n, -2n).max(Vector.zero(2))).toEqual(v(1n, 0n));
    expect(v(1n, -2n).min(Vector.zero(2))).toEqual(v(0n, -2n));
  });

  it("dá o maior valor absoluto entre as coordenadas", () => {
    expect(v(3n, -7n, 5n).maxNorm()).toBe(7n);
  });

  it("não muda quando opera", () => {
    const a = v(1n, 2n);

    a.add(v(10n, 20n));

    expect(a).toEqual(v(1n, 2n));
  });

  it("recusa vetores de tamanhos diferentes", () => {
    expect(() => v(1n, 2n).add(v(1n))).toThrow("Vetores de tamanhos diferentes: falta a coordenada 1");
  });
});
