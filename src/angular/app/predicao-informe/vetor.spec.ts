import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ehZero } from "./vetor";
import { normaDoMaximo } from "./vetor";

describe("Vetor", () => {
  it("diz se é zero em todos os anos", () => {
    expect(ehZero([0n, 0n, 0n])).toBe(true);
    expect(ehZero([0n, 1n])).toBe(false);
  });

  it("dá o maior valor absoluto entre os anos", () => {
    expect(normaDoMaximo([3n, -7n, 5n])).toBe(7n);
  });
});
