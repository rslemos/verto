import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { CampoPredito } from "./predicao";
import { somaHapax } from "./somados";
import type { SomasDoAno } from "./somas";

// inventado: o imposto retido é −Q900; em 2026 vem o hapax Q950
const CAMPO: CampoPredito = {
  campo: "tributaveis.impostoRetido",
  incompleta: false,
  semFormula: undefined,
  solucoes: [{
    formula: { sinal: -1n, codigos: ["Q900"] },
    calculado: new Map([[2026, 2900n], [2025, 2600n]]),
    parcelas: new Map([["Q900", new Map([[2026, 2900n], [2025, 2600n]])]]),
    foraDaCurva: [],
    erro: 0n,
    neutros: [],
  }],
  anos: [{ ano: 2026, papel: "predizer", informe: undefined }, { ano: 2025, papel: "explicar", informe: 2600n }],
};
const SOMAS: readonly SomasDoAno[] = [
  { ano: 2026, verbas: new Map([["Q900", -2900n], ["Q950", -100n]]), campos: undefined },
  { ano: 2025, verbas: new Map([["Q900", -2600n]]), campos: undefined },
];

describe("somaHapax", () => {
  it("soma o hapax ao ano com o sinal da fórmula, sem fazer dele uma verba da fórmula", () => {
    const [solucao] = somaHapax(CAMPO, [{ ano: 2026, codigo: "Q950" }], SOMAS).solucoes;
    expect(solucao?.calculado).toEqual(new Map([[2026, 3000n], [2025, 2600n]]));
    expect(solucao?.parcelas.has("Q950")).toBe(false);
    expect(solucao?.comHapax).toEqual([2026]);
  });

  it("não soma de novo a verba que a fórmula já tem", () => {
    expect(somaHapax(CAMPO, [{ ano: 2026, codigo: "Q900" }], SOMAS)).toEqual(CAMPO);
  });

  it("não soma no ano que deixou de ser predito", () => {
    expect(somaHapax(CAMPO, [{ ano: 2025, codigo: "Q950" }], SOMAS)).toBe(CAMPO);
  });

  it("deixa o campo como está sem nada somado", () => {
    expect(somaHapax(CAMPO, [], SOMAS)).toBe(CAMPO);
  });
});
