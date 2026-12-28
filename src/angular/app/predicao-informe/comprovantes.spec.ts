import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Comprovantes } from "./acervo";
import { ondeAparece } from "./comprovantes";
import { quantosPorTipo } from "./comprovantes";

const COMPROVANTES: Comprovantes = {
  pagamentos: new Map([
    [1, { ano: 2025, data: "2025-01-30", tipo: "mensal" }],
    [2, { ano: 2025, data: "2025-02-27", tipo: "mensal" }],
    [3, { ano: 2025, data: "2025-02-15", tipo: "adiantamento" }],
    [4, { ano: 2024, data: "2024-01-30", tipo: "mensal" }],
  ]),
  porCodigo: new Map([["Q001", new Set([1, 2, 3, 4])], ["Q900", new Set([1, 2])], ["Q901", new Set([2])]]),
};

describe("quantosPorTipo", () => {
  it("conta só os pagamentos do ano com alguma das verbas", () => {
    expect(quantosPorTipo(COMPROVANTES, ["Q900"], 2025)).toEqual(new Map([["mensal", 2]]));
  });

  it("conta uma vez o pagamento com mais de uma das verbas", () => {
    expect(quantosPorTipo(COMPROVANTES, ["Q900", "Q901"], 2025)).toEqual(new Map([["mensal", 2]]));
  });

  it("não conta nada da verba que o acervo não tem", () => {
    expect(quantosPorTipo(COMPROVANTES, ["Q777"], 2025)).toEqual(new Map());
  });
});

describe("ondeAparece", () => {
  it("dá os pagamentos do ano com a verba, por tipo, com o dia e o mês, em ordem de data", () => {
    expect(ondeAparece(COMPROVANTES, "Q001", 2025)).toBe("2× mensal (30/01, 27/02) · 1× adiantamento (15/02)");
  });
});
