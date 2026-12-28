import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { hapax } from "./hapax";
import type { SomasDoAno } from "./somas";

const ano = (numero: number, verbas: [string, bigint][]): SomasDoAno => ({ ano: numero, verbas: new Map(verbas), campos: undefined });

describe("hapax", () => {
  it("dá as verbas do ano a predizer que nenhum ano de referência tem, com o valor", () => {
    const somas = [ano(2026, [["Q900", -10n], ["Q001", 100n], ["Q778", 5n]]), ano(2025, [["Q001", 90n]]), ano(2024, [["Q900", -9n]])];

    expect(hapax(somas, [2026], [2025, 2024])).toEqual(new Map([[2026, [{ codigo: "Q778", valor: 5n }]]]));
  });

  it("dá os hapax de cada ano a predizer sem olhar os outros anos a predizer", () => {
    const somas = [ano(2026, [["Q778", 5n]]), ano(2025, [["Q778", 4n]]), ano(2024, [["Q001", 90n]])];

    expect(hapax(somas, [2026, 2025], [2024])).toEqual(new Map([
      [2026, [{ codigo: "Q778", valor: 5n }]], [2025, [{ codigo: "Q778", valor: 4n }]],
    ]));
  });

  it("deixa de fora o ano a predizer sem hapax", () => {
    const somas = [ano(2026, [["Q001", 100n]]), ano(2025, [["Q001", 90n]])];

    expect(hapax(somas, [2026], [2025])).toEqual(new Map());
  });
});
