import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { aprendizado } from "./predicao";
import { piorCaso } from "./predicao";
import type { Papel } from "./predicao";
import type { SomasDoAno } from "./somas";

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

// o aprendizado inteiro, sem esperar campo a campo
function prediz(somas: readonly SomasDoAno[], papeis: ReadonlyMap<number, Papel>) {
  const { neutros, campos } = aprendizado(somas, papeis);
  return { neutros, campos: [...campos] };
}

describe("aprendizado", () => {
  it("aprende a fórmula de cada campo nos anos em Explicar", () => {
    const { campos } = prediz(SOMAS, PAPEIS);

    const formulas = (campo: string) => campos.find(c => c.campo === campo)?.solucoes.map(s => s.formula);
    expect(formulas("tributaveis.totalDosRendimentos")).toEqual([{ sinal: 1n, codigos: ["Q001"] }]);
    expect(formulas("tributaveis.impostoRetido")).toEqual([{ sinal: -1n, codigos: ["Q900"] }]);
    expect(formulas("exclusivos.decimoTerceiro")).toEqual([{ sinal: 1n, codigos: ["Q130"] }]);
  });

  it("calcula cada campo em cada ano, ao lado do informe", () => {
    const imposto = prediz(SOMAS, PAPEIS).campos.find(c => c.campo === "tributaveis.impostoRetido");

    expect(imposto?.anos).toEqual([
      { ano: 2026, papel: "predizer", informe: undefined },
      { ano: 2025, papel: "explicar", informe: 27000n },
      { ano: 2024, papel: "explicar", informe: 25000n },
    ]);
    expect(imposto?.solucoes[0]?.calculado).toEqual(new Map([[2026, 30000n], [2025, 27000n], [2024, 25000n]]));
    // o imposto é desconto: as parcelas vêm com o sinal da fórmula
    expect(imposto?.solucoes[0]?.parcelas).toEqual(new Map([["Q900", new Map([[2026, 30000n], [2025, 27000n], [2024, 25000n]])]]));
  });

  it("deixa de fora das parcelas o ano em que a verba não aparece", () => {
    const decimo = prediz(SOMAS, PAPEIS).campos.find(c => c.campo === "exclusivos.decimoTerceiro");

    // Q130 só em 2026 e 2024
    expect(decimo?.solucoes[0]?.parcelas).toEqual(new Map([["Q130", new Map([[2026, 12000n], [2024, 10000n]])]]));
  });

  it("deixa de fora o ano ignorado, no aprendizado e na saída", () => {
    const papeis = new Map<number, Papel>([[2026, "predizer"], [2025, "ignorar"], [2024, "explicar"]]);

    const salario = prediz(SOMAS, papeis).campos.find(c => c.campo === "tributaveis.totalDosRendimentos");

    expect(salario?.anos.map(a => a.ano)).toEqual([2026, 2024]);
    expect([...salario?.solucoes[0]?.calculado.keys() ?? []]).toEqual([2026, 2024]);
  });

  it("não dá fórmula ao campo que nenhum conjunto de verbas explica", () => {
    const somas = SOMAS.map(s => s.campos === undefined ? s : { ...s, campos: new Map([["tributaveis.totalDosRendimentos", 999n]]) });

    const salario = prediz(somas, PAPEIS).campos.find(c => c.campo === "tributaveis.totalDosRendimentos");

    expect(salario?.solucoes).toEqual([]);
    expect(salario?.semFormula).toBe("nao-achada");
  });

  it("não dá fórmula ao campo que nenhum ano em Explicar tem", () => {
    const molestia = prediz(SOMAS, PAPEIS).campos.find(c => c.campo === "isentos.molestiaGrave");

    expect(molestia?.solucoes).toEqual([]);
    expect(molestia?.semFormula).toBe("sem-informe");
  });

  it("ignora no campo o ano em Explicar que não o tem", () => {
    const somas = SOMAS.map(s => s.ano !== 2025 || s.campos === undefined ? s : {
      ...s, campos: new Map([...s.campos].filter(([campo]) => campo !== "exclusivos.decimoTerceiro")),
    });

    const decimo = prediz(somas, PAPEIS).campos.find(c => c.campo === "exclusivos.decimoTerceiro");

    expect(decimo?.solucoes.map(s => s.formula)).toEqual([{ sinal: 1n, codigos: ["Q130"] }]);
    expect(decimo?.solucoes[0]?.foraDaCurva).toEqual([]);
    expect([...decimo?.solucoes[0]?.calculado.keys() ?? []]).toEqual([2026, 2024]);
  });

  it("não dá fórmula ao campo zerado em todo ano em Explicar", () => {
    const somas = SOMAS.map(s => ({ ...s, campos: new Map([...s.campos ?? [], ["isentos.jurosDeMora", 0n]]) }));

    const juros = prediz(somas, PAPEIS).campos.find(c => c.campo === "isentos.jurosDeMora");

    expect(juros?.solucoes).toEqual([]);
    expect(juros?.semFormula).toBe("zerado");
  });

  it("não aprende nada sem ano em Explicar", () => {
    const papeis = new Map<number, Papel>([[2026, "predizer"], [2025, "predizer"]]);

    expect(prediz(SOMAS, papeis).campos.every(c => c.solucoes.length === 0 && c.semFormula === "sem-treino")).toBe(true);
  });

  it("acha os grupos neutros nos anos em Explicar", () => {
    const comEstorno = SOMAS.map(s => s.ano === 2026 ? s : {
      ...s, verbas: new Map([...s.verbas, ["Q100", 500n], ["Q910", -500n]]),
    });

    expect(prediz(comEstorno, PAPEIS).neutros.map(grupo => new Set(grupo))).toEqual([new Set(["Q100", "Q910"])]);
  });

  // o imposto retido de 2021 a 2025; 2026 em Predizer
  function explicando(anos: readonly (readonly [number, bigint, bigint, bigint])[]): {
    somas: SomasDoAno[];
    papeis: Map<number, Papel>;
  } {
    const somas: SomasDoAno[] = [
      { ano: 2026, verbas: new Map([["Q900", -300n], ["Q901", -50n]]), campos: undefined },
      ...anos.map(([ano, q900, q901, informe]) => ({
        ano, verbas: new Map([["Q900", q900], ["Q901", q901]]), campos: new Map([["tributaveis.impostoRetido", informe]]),
      })),
    ];
    const papeis = new Map<number, Papel>([[2026, "predizer"], ...anos.map(([ano]) => [ano, "explicar"] as const)]);
    return { somas, papeis };
  }

  it("aprende no regime recente quando a fórmula mudou no tempo", () => {
    // até 2022, o imposto saía de Q900; de 2023 em diante, passou a sair também de Q901
    const { somas, papeis } = explicando([
      [2025, -270n, -40n, 310n], [2024, -250n, -30n, 280n], [2023, -240n, -20n, 260n],
      [2022, -230n, -15n, 230n], [2021, -220n, -10n, 220n],
    ]);

    const imposto = prediz(somas, papeis).campos.find(c => c.campo === "tributaveis.impostoRetido");

    expect(imposto?.solucoes.map(s => s.formula)).toEqual([{ sinal: -1n, codigos: ["Q900", "Q901"] }]);
    expect(imposto?.solucoes[0]?.foraDaCurva).toEqual([2022, 2021]);
    expect(imposto?.solucoes[0]?.calculado.get(2026)).toBe(350n);
  });

  it("deixa de fora o ano ruim no meio", () => {
    const { somas, papeis } = explicando([
      [2025, -270n, -40n, 270n], [2024, -250n, -30n, 260n], [2023, -240n, -20n, 240n], [2022, -230n, -15n, 230n],
    ]);

    const imposto = prediz(somas, papeis).campos.find(c => c.campo === "tributaveis.impostoRetido");

    expect(imposto?.solucoes.map(s => s.formula)).toEqual([{ sinal: -1n, codigos: ["Q900"] }]);
    expect(imposto?.solucoes[0]?.foraDaCurva).toEqual([2024]);
  });

  it("põe primeiro a fórmula de menor erro acumulado", () => {
    // Q500 erra 2024 por 50; Q501 erra 2023 por 10
    const ano = (ano: number, q500: bigint, q501: bigint, informe: bigint): SomasDoAno => ({
      ano, verbas: new Map([["Q500", q500], ["Q501", q501]]), campos: new Map([["tributaveis.totalDosRendimentos", informe]]),
    });
    const somas = [
      ano(2025, 100n, 100n, 100n), ano(2024, 200n, 250n, 250n), ano(2023, 300n, 310n, 300n), ano(2022, 400n, 400n, 400n),
    ];
    const papeis = new Map(somas.map(s => [s.ano, "explicar"] as const));

    const salario = prediz(somas, papeis).campos.find(c => c.campo === "tributaveis.totalDosRendimentos");

    expect(salario?.solucoes.map(s => [s.formula.codigos, s.foraDaCurva, s.erro])).toEqual([
      [["Q501"], [2023], 10n],
      [["Q500"], [2024], 50n],
    ]);
  });

  it("guarda na solução os grupos neutros do treino que a achou", () => {
    // Q300 e Q930 se anulam em todo ano, menos no ano ruim, 2024
    const { somas, papeis } = explicando([
      [2025, -270n, -40n, 270n], [2024, -250n, -30n, 260n], [2023, -240n, -20n, 240n], [2022, -230n, -15n, 230n],
    ]);
    const comPar = somas.map(s => s.ano === 2026 ? s : {
      ...s, verbas: new Map([...s.verbas, ["Q300", 50n], ["Q930", s.ano === 2024 ? -45n : -50n]]),
    });

    const { campos, neutros } = prediz(comPar, papeis);

    expect(neutros).toEqual([]);
    const imposto = campos.find(c => c.campo === "tributaveis.impostoRetido");
    expect(imposto?.solucoes.map(s => s.formula)).toEqual([{ sinal: -1n, codigos: ["Q900"] }]);
    expect(imposto?.solucoes[0]?.neutros.map(grupo => new Set(grupo))).toEqual([new Set(["Q300", "Q930"])]);
  });

  it("não treina com menos de 3 anos para deixar algum ano de fora", () => {
    const { somas, papeis } = explicando([[2025, -270n, -40n, 270n], [2024, -250n, -30n, 260n], [2023, -240n, -20n, 240n]]);

    expect(prediz(somas, papeis).campos.find(c => c.campo === "tributaveis.impostoRetido")?.solucoes).toEqual([]);
  });

  it("não põe ano fora da curva quando a fórmula explica todos", () => {
    const imposto = prediz(SOMAS, PAPEIS).campos.find(c => c.campo === "tributaveis.impostoRetido");

    expect(imposto?.solucoes[0]?.foraDaCurva).toEqual([]);
  });
});

describe("piorCaso", () => {
  it("conta os treinos de todos os níveis: todos os anos, sem um, sem dois, e as janelas", () => {
    // 9 anos: 1 + 9 + 36 + 4 + 5 + 6 + 7 = 68
    expect(piorCaso(9).treinos).toBe(68);
  });

  it("não tem treino sem ano em Explicar", () => {
    expect(piorCaso(0)).toEqual(expect.objectContaining({ treinos: 0, ms: 0 }));
  });
});
