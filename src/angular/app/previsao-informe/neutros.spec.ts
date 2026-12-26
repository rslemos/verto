import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { paresNeutros } from "./neutros";

describe("paresNeutros", () => {
  it("acha as duas verbas que somam zero num ano", () => {
    const ano = new Map([["Q001", 100000n], ["MO03", 50000n], ["MZ03", -50000n]]);

    expect(paresNeutros([ano], [])).toEqual([["MO03", "MZ03"]]);
  });

  it("junta os pares de todos os anos, cada um uma vez", () => {
    const anos = [
      new Map([["MO03", 50000n], ["MZ03", -50000n]]),
      new Map([["MO03", 40000n], ["MZ03", -40000n], ["0Z90", 1000n], ["2Z90", -1000n]]),
    ];

    expect(paresNeutros(anos, [])).toEqual([["MO03", "MZ03"], ["0Z90", "2Z90"]]);
  });

  it("não acha grupo de três verbas", () => {
    const ano = new Map([["A", 100n], ["B", 50n], ["C", -150n]]);

    expect(paresNeutros([ano], [])).toEqual([]);
  });

  it("põe primeiro o par que zera em mais anos", () => {
    const anos = [
      new Map([["A", 10n], ["B", -10n], ["X", 5n], ["Y", -5n]]),
      new Map([["A", 10n], ["B", -9n], ["X", 7n], ["Y", -7n]]),
    ];

    expect(paresNeutros(anos, [])).toEqual([["X", "Y"], ["A", "B"]]);
  });

  it("no empate, põe primeiro o par de menor diferença nos outros anos", () => {
    const anos = [
      new Map([["A", 10n], ["B", -10n], ["X", 5n], ["Y", -5n]]),
      new Map([["A", 10n], ["B", 30n], ["X", 7n], ["Y", -8n]]),
    ];

    expect(paresNeutros(anos, [])).toEqual([["X", "Y"], ["A", "B"]]);
  });

  it("conta o ano sem nenhuma das duas verbas como um zero", () => {
    const anos = [
      new Map([["A", 10n], ["B", -10n], ["X", 5n], ["Y", -5n]]),
      new Map([["A", 20n], ["B", -20n]]),
      new Map([["A", 10n], ["B", -9n]]),
    ];

    expect(paresNeutros(anos, [])).toEqual([["X", "Y"], ["A", "B"]]);
  });

  it("põe o zero de verdade antes do ano sem nenhuma das duas verbas", () => {
    const anos = [
      new Map([["A", 10n], ["B", -10n], ["X", 5n], ["Y", -5n]]),
      new Map([["X", 7n], ["Y", -7n]]),
    ];

    expect(paresNeutros(anos, [])).toEqual([["X", "Y"], ["A", "B"]]);
  });

  it("ordena só pelos exemplos: o ano em Previsão não conta", () => {
    const exemplos = [
      new Map([["A", 10n], ["B", -10n], ["X", 5n], ["Y", -5n]]),
      new Map([["A", 20n], ["B", -20n]]),
    ];
    const previsao = new Map([["A", 10n], ["B", 90n], ["X", 7n], ["Y", -7n]]);

    expect(paresNeutros(exemplos, [previsao])).toEqual([["A", "B"], ["X", "Y"]]);
  });

  it("no empate dos exemplos, põe primeiro o par de menor diferença nas previsões", () => {
    const exemplo = new Map([["A", 10n], ["B", -10n], ["X", 5n], ["Y", -5n]]);
    const previsao = new Map([["A", 10n], ["B", -9n], ["X", 7n], ["Y", -7n]]);

    expect(paresNeutros([exemplo], [previsao])).toEqual([["X", "Y"], ["A", "B"]]);
  });

  it("acha também os pares que só zeram nas previsões", () => {
    const exemplo = new Map([["A", 10n], ["B", -9n]]);
    const previsao = new Map([["A", 10n], ["B", -10n]]);

    expect(paresNeutros([exemplo], [previsao])).toEqual([["A", "B"]]);
  });
});
