import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { primeiraSolucao } from "./busca";

describe("primeiraSolucao", () => {
  it("acha as verbas cuja soma bate com o campo em todos os anos", () => {
    const verbas = [
      { codigo: "Q001", valores: [1000n, 1100n] },
      { codigo: "Q002", valores: [300n, 0n] },
      { codigo: "Q003", valores: [50n, 70n] },
    ];

    expect(new Set(primeiraSolucao(verbas, [1050n, 1170n]))).toEqual(new Set(["Q001", "Q003"]));
  });

  it("aceita desconto, que entra negativo", () => {
    const verbas = [
      { codigo: "Q001", valores: [1000n, 1100n] },
      { codigo: "Q900", valores: [-100n, -110n] },
    ];

    expect(new Set(primeiraSolucao(verbas, [900n, 990n]))).toEqual(new Set(["Q001", "Q900"]));
  });

  it("recusa o conjunto que bate num ano só", () => {
    const verbas = [
      { codigo: "Q001", valores: [1000n, 1100n] },
      { codigo: "Q002", valores: [50n, 60n] },
      { codigo: "Q003", valores: [50n, 70n] },
    ];

    expect(new Set(primeiraSolucao(verbas, [1050n, 1170n]))).toEqual(new Set(["Q001", "Q003"]));
  });

  it("não acha nada quando nenhum conjunto bate", () => {
    const verbas = [
      { codigo: "Q001", valores: [1000n, 1100n] },
      { codigo: "Q002", valores: [300n, 0n] },
    ];

    expect(primeiraSolucao(verbas, [1001n, 1100n])).toBeUndefined();
  });

  it("explica o campo zerado em todos os anos sem nenhuma verba", () => {
    expect(primeiraSolucao([{ codigo: "Q001", valores: [1000n, 1100n] }], [0n, 0n])).toEqual([]);
  });

  it("ignora a verba zerada em todos os anos", () => {
    const verbas = [
      { codigo: "Q000", valores: [0n, 0n] },
      { codigo: "Q001", valores: [1000n, 1100n] },
    ];

    expect(primeiraSolucao(verbas, [1000n, 1100n])).toEqual(["Q001"]);
  });
});
