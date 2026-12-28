import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { gruposNeutros } from "./busca";
import { Orcamento } from "./busca";
import { solucoes } from "./busca";

function semLimite(): Orcamento {
  return new Orcamento(Infinity);
}

function conjuntos(solucoes: readonly (readonly string[])[]): Set<string>[] {
  return solucoes.map(codigos => new Set(codigos));
}

describe("solucoes", () => {
  it("acha as verbas cuja soma bate com o campo em todos os anos", () => {
    const verbas = [
      { codigo: "Q001", valores: [1000n, 1100n] },
      { codigo: "Q002", valores: [300n, 0n] },
      { codigo: "Q003", valores: [50n, 70n] },
    ];

    expect(conjuntos(solucoes(verbas, [1050n, 1170n], [], Infinity, 100, semLimite()))).toEqual([new Set(["Q001", "Q003"])]);
  });

  it("aceita desconto, que entra negativo", () => {
    const verbas = [
      { codigo: "Q001", valores: [1000n, 1100n] },
      { codigo: "Q900", valores: [-100n, -110n] },
    ];

    expect(conjuntos(solucoes(verbas, [900n, 990n], [], Infinity, 100, semLimite()))).toEqual([new Set(["Q001", "Q900"])]);
  });

  it("recusa o conjunto que bate num ano só", () => {
    const verbas = [
      { codigo: "Q001", valores: [1000n, 1100n] },
      { codigo: "Q002", valores: [50n, 60n] },
      { codigo: "Q003", valores: [50n, 70n] },
    ];

    expect(conjuntos(solucoes(verbas, [1050n, 1170n], [], Infinity, 100, semLimite()))).toEqual([new Set(["Q001", "Q003"])]);
  });

  it("acha todas as soluções", () => {
    const verbas = [
      { codigo: "Q001", valores: [1000n, 1100n] },
      { codigo: "Q002", valores: [1000n, 1100n] },
      { codigo: "Q003", valores: [50n, 70n] },
    ];

    expect(conjuntos(solucoes(verbas, [1050n, 1170n], [], Infinity, 100, semLimite()))).toEqual([new Set(["Q001", "Q003"]), new Set(["Q002", "Q003"])]);
  });

  it("não acha nada quando nenhum conjunto bate", () => {
    const verbas = [
      { codigo: "Q001", valores: [1000n, 1100n] },
      { codigo: "Q002", valores: [300n, 0n] },
    ];

    expect(solucoes(verbas, [1001n, 1100n], [], Infinity, 100, semLimite())).toEqual([]);
  });

  it("explica o campo zerado em todos os anos sem nenhuma verba", () => {
    expect(solucoes([{ codigo: "Q001", valores: [1000n, 1100n] }], [0n, 0n], [], Infinity, 100, semLimite())).toEqual([[]]);
  });

  it("ignora a verba zerada em todos os anos", () => {
    const verbas = [
      { codigo: "Q000", valores: [0n, 0n] },
      { codigo: "Q001", valores: [1000n, 1100n] },
    ];

    expect(solucoes(verbas, [1000n, 1100n], [], Infinity, 100, semLimite())).toEqual([["Q001"]]);
  });

  it("para ao achar o limite de soluções", () => {
    const verbas = [
      { codigo: "Q001", valores: [1000n, 1100n] },
      { codigo: "Q002", valores: [1000n, 1100n] },
      { codigo: "Q003", valores: [1000n, 1100n] },
    ];

    expect(solucoes(verbas, [1000n, 1100n], [], Infinity, 2, semLimite())).toHaveLength(2);
  });

  it("só aceita soluções com até o máximo de verbas", () => {
    const verbas = [
      { codigo: "Q001", valores: [600n, 660n] },
      { codigo: "Q002", valores: [400n, 440n] },
      { codigo: "Q003", valores: [1000n, 1100n] },
    ];

    expect(solucoes(verbas, [1000n, 1100n], [], 1, 100, semLimite())).toEqual([["Q003"]]);
  });

  it("para quando o orçamento acaba", () => {
    const verbas = [
      { codigo: "Q001", valores: [1000n, 1100n] },
      { codigo: "Q003", valores: [50n, 70n] },
    ];
    const orcamento = new Orcamento(2);

    expect(solucoes(verbas, [1050n, 1170n], [], Infinity, 100, orcamento)).toEqual([]);
    expect(orcamento.estourou).toBe(true);
  });

  it("não estoura o orçamento que basta", () => {
    const orcamento = new Orcamento(100);

    solucoes([{ codigo: "Q001", valores: [1000n, 1100n] }], [1000n, 1100n], [], Infinity, 100, orcamento);

    expect(orcamento.estourou).toBe(false);
  });

  it("descarta a solução que contém um grupo neutro inteiro", () => {
    const verbas = [
      { codigo: "Q001", valores: [1000n, 1100n] },
      { codigo: "Q100", valores: [100n, 110n] },
      { codigo: "Q900", valores: [-100n, -110n] },
    ];

    expect(solucoes(verbas, [1000n, 1100n], [["Q100", "Q900"]], Infinity, 100, semLimite())).toEqual([["Q001"]]);
  });

  it("aceita a solução com parte de um grupo neutro", () => {
    const verbas = [
      { codigo: "Q001", valores: [100n, 100n] },
      { codigo: "Q002", valores: [60n, 40n] },
      { codigo: "Q901", valores: [-60n, -40n] },
      { codigo: "Q902", valores: [-40n, -60n] },
    ];

    expect(conjuntos(solucoes(verbas, [100n, 100n], [["Q001", "Q901", "Q902"]], Infinity, 100, semLimite()))).toEqual([
      new Set(["Q001", "Q002", "Q901"]),
      new Set(["Q001"]),
    ]);
  });
});

describe("gruposNeutros", () => {
  it("acha a verba e o estorno", () => {
    const verbas = [
      { codigo: "Q001", valores: [1000n, 1100n] },
      { codigo: "Q100", valores: [100n, 110n] },
      { codigo: "Q900", valores: [-100n, -110n] },
    ];

    expect(conjuntos(gruposNeutros(verbas))).toEqual([new Set(["Q100", "Q900"])]);
  });

  it("só acha os grupos mínimos", () => {
    const verbas = [
      { codigo: "Q001", valores: [100n, 0n] },
      { codigo: "Q901", valores: [-100n, 0n] },
      { codigo: "Q002", valores: [0n, 50n] },
      { codigo: "Q902", valores: [0n, -50n] },
    ];

    expect(conjuntos(gruposNeutros(verbas))).toEqual([new Set(["Q001", "Q901"]), new Set(["Q002", "Q902"])]);
  });

  it("só acha pares", () => {
    const verbas = [
      { codigo: "Q001", valores: [100n, 100n] },
      { codigo: "Q901", valores: [-60n, -40n] },
      { codigo: "Q902", valores: [-40n, -60n] },
    ];

    expect(gruposNeutros(verbas)).toEqual([]);
  });

  it("ignora a verba zerada em todos os anos", () => {
    const verbas = [
      { codigo: "Q000", valores: [0n, 0n] },
      { codigo: "Q999", valores: [0n, 0n] },
    ];

    expect(gruposNeutros(verbas)).toEqual([]);
  });
});
