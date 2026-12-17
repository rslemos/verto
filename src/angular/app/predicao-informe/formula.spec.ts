import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { aprendeFormula } from "./formula";

describe("aprendeFormula", () => {
  it("dá o campo pela soma das verbas", () => {
    const verbas = [
      { codigo: "Q001", valores: [1000n, 1100n] },
      { codigo: "Q900", valores: [-100n, -110n] },
    ];

    expect(aprendeFormula(verbas, [1000n, 1100n])).toEqual({ sinal: 1n, codigos: ["Q001"] });
  });

  it("dá o campo feito de descontos pelo oposto da soma", () => {
    const verbas = [
      { codigo: "Q001", valores: [1000n, 1100n] },
      { codigo: "Q900", valores: [-100n, -110n] },
      { codigo: "Q901", valores: [-20n, -30n] },
    ];

    const formula = aprendeFormula(verbas, [120n, 140n]);

    expect(formula?.sinal).toBe(-1n);
    expect(new Set(formula?.codigos)).toEqual(new Set(["Q900", "Q901"]));
  });

  it("não dá fórmula quando nem a soma nem o oposto batem", () => {
    expect(aprendeFormula([{ codigo: "Q001", valores: [1000n, 1100n] }], [500n, 1100n])).toBeUndefined();
  });
});
