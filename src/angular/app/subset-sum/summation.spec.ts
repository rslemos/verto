import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Summation } from "./summation";

const VALORES = new Map([["a", 10n], ["b", 3n]]);
const valor = (termo: string) => VALORES.get(termo) ?? 0n;

describe("Summation", () => {
  it("soma o valor dos termos", () => {
    expect(new Summation(false, ["a", "b"]).evaluate(valor)).toBe(13n);
  });

  it("troca o sinal da soma negativa", () => {
    expect(new Summation(true, ["a", "b"]).evaluate(valor)).toBe(-13n);
  });

  it("dá zero sem termos", () => {
    expect(new Summation(false, []).evaluate(valor)).toBe(0n);
  });
});
