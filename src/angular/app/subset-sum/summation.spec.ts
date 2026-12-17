import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { evaluate } from "./summation";

const VALORES = new Map([["a", 10n], ["b", 3n]]);
const valor = (termo: string) => VALORES.get(termo) ?? 0n;

describe("evaluate", () => {
  it("soma o valor dos termos", () => {
    expect(evaluate({ negative: false, terms: ["a", "b"] }, valor)).toBe(13n);
  });

  it("troca o sinal da soma negativa", () => {
    expect(evaluate({ negative: true, terms: ["a", "b"] }, valor)).toBe(-13n);
  });

  it("dá zero sem termos", () => {
    expect(evaluate({ negative: false, terms: [] }, valor)).toBe(0n);
  });
});
