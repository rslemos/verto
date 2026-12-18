import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { SomasDoAno } from "./acervo-da-predicao";
import { prediz } from "./predicao";
import type { Papel } from "./predicao";

// inventado: o salário Q001 e o desconto do imposto Q900; o 13º Q130 só em 2024 e 2026
const SOMAS: SomasDoAno[] = [
  { ano: 2026, verbas: new Map([["Q001", 130000n], ["Q130", 12000n], ["Q900", -30000n]]), campos: undefined },
  {
    ano: 2025, verbas: new Map([["Q001", 120000n], ["Q900", -27000n]]),
    campos: new Map([
      ["tributaveis.totalDosRendimentos", 120000n], ["tributaveis.impostoRetido", 27000n], ["exclusivos.decimoTerceiro", 0n],
    ]),
  },
  {
    ano: 2024, verbas: new Map([["Q001", 110000n], ["Q130", 10000n], ["Q900", -25000n]]),
    campos: new Map([
      ["tributaveis.totalDosRendimentos", 110000n], ["tributaveis.impostoRetido", 25000n],
      ["exclusivos.decimoTerceiro", 10000n],
    ]),
  },
];

const PAPEIS = new Map<number, Papel>([[2026, "predizer"], [2025, "explicar"], [2024, "explicar"]]);

describe("prediz", () => {
  it("aprende a fórmula de cada campo nos anos em Explicar", () => {
    const campos = prediz(SOMAS, PAPEIS);

    expect(campos.find(c => c.campo === "tributaveis.totalDosRendimentos")?.formula).toEqual({ sinal: 1n, codigos: ["Q001"] });
    expect(campos.find(c => c.campo === "tributaveis.impostoRetido")?.formula).toEqual({ sinal: -1n, codigos: ["Q900"] });
    expect(campos.find(c => c.campo === "exclusivos.decimoTerceiro")?.formula).toEqual({ sinal: 1n, codigos: ["Q130"] });
  });

  it("calcula cada campo em cada ano, ao lado do informe", () => {
    const imposto = prediz(SOMAS, PAPEIS).find(c => c.campo === "tributaveis.impostoRetido");

    expect(imposto?.anos).toEqual([
      { ano: 2026, papel: "predizer", informe: undefined, calculado: 30000n },
      { ano: 2025, papel: "explicar", informe: 27000n, calculado: 27000n },
      { ano: 2024, papel: "explicar", informe: 25000n, calculado: 25000n },
    ]);
  });

  it("deixa de fora o ano ignorado, no aprendizado e na saída", () => {
    const papeis = new Map<number, Papel>([[2026, "predizer"], [2025, "ignorar"], [2024, "explicar"]]);

    const salario = prediz(SOMAS, papeis).find(c => c.campo === "tributaveis.totalDosRendimentos");

    expect(salario?.anos.map(a => a.ano)).toEqual([2026, 2024]);
  });

  it("não dá fórmula ao campo que nenhum conjunto de verbas explica", () => {
    const somas = SOMAS.map(s => s.ano === 2024 ? { ...s, campos: new Map([["tributaveis.totalDosRendimentos", 999n]]) } : s);

    const salario = prediz(somas, PAPEIS).find(c => c.campo === "tributaveis.totalDosRendimentos");

    expect(salario?.formula).toBeUndefined();
    expect(salario?.anos.map(a => a.calculado)).toEqual([undefined, undefined, undefined]);
  });

  it("não dá fórmula ao campo que algum ano em Explicar não leu", () => {
    expect(prediz(SOMAS, PAPEIS).find(c => c.campo === "isentos.molestiaGrave")?.formula).toBeUndefined();
  });

  it("não dá fórmula ao campo zerado em todo ano em Explicar", () => {
    const somas = SOMAS.map(s => ({ ...s, campos: new Map([...s.campos ?? [], ["isentos.jurosDeMora", 0n]]) }));

    expect(prediz(somas, PAPEIS).find(c => c.campo === "isentos.jurosDeMora")?.formula).toBeUndefined();
  });

  it("não aprende nada sem ano em Explicar", () => {
    const papeis = new Map<number, Papel>([[2026, "predizer"], [2025, "predizer"]]);

    expect(prediz(SOMAS, papeis).every(c => c.formula === undefined)).toBe(true);
  });
});
