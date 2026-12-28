import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Orcamento } from "./busca";
import { aprendeFormulas } from "./formula";

describe("aprendeFormulas", () => {
  it("dá o campo pela soma das verbas", () => {
    const verbas = [
      { codigo: "Q001", valores: [1000n, 1100n] },
      { codigo: "Q900", valores: [-100n, -110n] },
    ];

    expect(aprendeFormulas(verbas, [1000n, 1100n], [], 100, new Orcamento(Infinity)).formulas).toEqual([{ sinal: 1n, codigos: ["Q001"] }]);
  });

  it("dá o campo feito de descontos pelo oposto da soma", () => {
    const verbas = [
      { codigo: "Q001", valores: [1000n, 1100n] },
      { codigo: "Q900", valores: [-100n, -110n] },
      { codigo: "Q901", valores: [-20n, -30n] },
    ];

    const [formula, ...outras] = aprendeFormulas(verbas, [120n, 140n], [], 100, new Orcamento(Infinity)).formulas;

    expect(formula?.sinal).toBe(-1n);
    expect(new Set(formula?.codigos)).toEqual(new Set(["Q900", "Q901"]));
    expect(outras).toEqual([]);
  });

  it("junta as fórmulas da soma e as do oposto", () => {
    const verbas = [
      { codigo: "Q001", valores: [100n, 110n] },
      { codigo: "Q900", valores: [-100n, -110n] },
    ];

    expect(aprendeFormulas(verbas, [100n, 110n], [], 100, new Orcamento(Infinity)).formulas).toEqual([
      { sinal: 1n, codigos: ["Q001"] },
      { sinal: -1n, codigos: ["Q900"] },
    ]);
  });

  it("não dá fórmula quando nem a soma nem o oposto batem", () => {
    expect(aprendeFormulas([{ codigo: "Q001", valores: [1000n, 1100n] }], [500n, 1100n], [], 100, new Orcamento(Infinity)).formulas).toEqual([]);
  });

  it("dá uma fórmula só sem verba nenhuma quando o campo é zero em todos os anos", () => {
    const verbas = [{ codigo: "Q001", valores: [1000n, 1100n] }];

    expect(aprendeFormulas(verbas, [0n, 0n], [], 100, new Orcamento(Infinity)).formulas).toEqual([{ sinal: 1n, codigos: [] }]);
  });

  it("põe primeiro a fórmula com menos verbas", () => {
    const verbas = [
      { codigo: "Q001", valores: [60n, 70n] },
      { codigo: "Q002", valores: [40n, 40n] },
      { codigo: "Q003", valores: [100n, 110n] },
    ];

    expect(aprendeFormulas(verbas, [100n, 110n], [], 100, new Orcamento(Infinity)).formulas.map(f => f.codigos.length)).toEqual([1, 2]);
  });

  it("no empate, põe primeiro a fórmula com verbas presentes em mais anos", () => {
    const verbas = [
      { codigo: "Q001", valores: [100n, 0n, 0n] },
      { codigo: "Q002", valores: [0n, 100n, 100n] },
      { codigo: "Q003", valores: [50n, 50n, 50n] },
      { codigo: "Q004", valores: [50n, 50n, 50n] },
    ];

    expect(aprendeFormulas(verbas, [100n, 100n, 100n], [], 100, new Orcamento(Infinity)).formulas.map(f => new Set(f.codigos))).toEqual([
      new Set(["Q003", "Q004"]),
      new Set(["Q001", "Q002"]),
    ]);
  });

  it("no empate, segue a ordem dos códigos", () => {
    const verbas = [
      { codigo: "Q002", valores: [100n, 110n] },
      { codigo: "Q001", valores: [100n, 110n] },
    ];

    expect(aprendeFormulas(verbas, [100n, 110n], [], 100, new Orcamento(Infinity)).formulas.map(f => f.codigos)).toEqual([["Q001"], ["Q002"]]);
  });

  it("para no teto e avisa que a busca ficou incompleta", () => {
    const verbas = [
      { codigo: "Q001", valores: [100n, 110n] },
      { codigo: "Q002", valores: [100n, 110n] },
      { codigo: "Q003", valores: [100n, 110n] },
    ];

    const { formulas, incompleta } = aprendeFormulas(verbas, [100n, 110n], [], 2, new Orcamento(Infinity));

    expect(formulas).toHaveLength(2);
    expect(incompleta).toBe(true);
  });

  it("não avisa quando acha todas", () => {
    const verbas = [
      { codigo: "Q001", valores: [100n, 110n] },
      { codigo: "Q002", valores: [100n, 110n] },
    ];

    expect(aprendeFormulas(verbas, [100n, 110n], [], 2, new Orcamento(Infinity)).incompleta).toBe(false);
  });

  it("avisa que a busca ficou incompleta quando o orçamento acaba", () => {
    const verbas = [
      { codigo: "Q001", valores: [100n, 110n] },
      { codigo: "Q002", valores: [100n, 110n] },
    ];

    expect(aprendeFormulas(verbas, [100n, 110n], [], 50, new Orcamento(1)).incompleta).toBe(true);
  });

  it("acha a fórmula curta mesmo quando o orçamento não basta para a busca completa", () => {
    // verbas grandes, positivas e negativas: a poda corta pouco, e a busca completa começa por elas
    const grandes = Array.from({ length: 16 }, (_, i) => ({
      codigo: `Q${100 + i}`,
      valores: [BigInt((i % 2 === 0 ? 1 : -1) * (1_000_000 + i * 7919)), BigInt((i % 3 === 0 ? 1 : -1) * (900_000 + i * 104_729))],
    }));
    const verbas = [...grandes, { codigo: "Q999", valores: [7n, 9n] }];

    const { formulas } = aprendeFormulas(verbas, [7n, 9n], [], 50, new Orcamento(4000));

    expect(formulas).toContainEqual({ sinal: 1n, codigos: ["Q999"] });
  });
});
