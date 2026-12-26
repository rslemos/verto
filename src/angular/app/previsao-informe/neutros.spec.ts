import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { paresNeutros } from "./neutros";

describe("paresNeutros", () => {
  it("acha as duas verbas que somam zero num ano", () => {
    const ano = new Map([["Q001", 100000n], ["MO03", 50000n], ["MZ03", -50000n]]);

    expect(paresNeutros([ano])).toEqual([["MO03", "MZ03"]]);
  });

  it("junta os pares de todos os anos, cada um uma vez", () => {
    const anos = [
      new Map([["MO03", 50000n], ["MZ03", -50000n]]),
      new Map([["MO03", 40000n], ["MZ03", -40000n], ["0Z90", 1000n], ["2Z90", -1000n]]),
    ];

    expect(paresNeutros(anos)).toEqual([["0Z90", "2Z90"], ["MO03", "MZ03"]]);
  });

  it("não acha grupo de três verbas", () => {
    const ano = new Map([["A", 100n], ["B", 50n], ["C", -150n]]);

    expect(paresNeutros([ano])).toEqual([]);
  });
});
