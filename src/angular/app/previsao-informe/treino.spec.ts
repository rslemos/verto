import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Summation } from "../subset-sum/summation";
import { Vector } from "../subset-sum/vector";
import { treina } from "./treino";
import { treinaCampo } from "./treino";
import type { Exemplo } from "./treino";

// as verbas pelo código, com o total de cada ano
function verbas(totais: { readonly [codigo: string]: readonly bigint[] }): Map<string, Vector> {
  return new Map(Object.entries(totais).map(([codigo, valores]) => [codigo, Vector.of(valores)]));
}

describe("treinaCampo", () => {
  it("dá o campo pela soma das verbas", () => {
    const totais = verbas({
      Q001: [1000n, 1100n],
      Q900: [-100n, -110n],
    });

    expect(treinaCampo(totais, Vector.of([1000n, 1100n]), []).somas).toEqual([new Summation(false, ["Q001"])]);
  });

  it("dá o campo feito de descontos pela soma negativa", () => {
    const totais = verbas({
      Q001: [1000n, 1100n],
      Q900: [-100n, -110n],
      Q901: [-20n, -30n],
    });

    const { somas } = treinaCampo(totais, Vector.of([120n, 140n]), []);

    expect(somas).toHaveLength(1);
    expect(somas[0]?.negative).toBe(true);
    expect(new Set(somas[0]?.terms)).toEqual(new Set(["Q900", "Q901"]));
  });

  it("dá todas as somas que batem, as positivas antes das negativas", () => {
    const totais = verbas({
      A: [100n, 200n],
      B: [100n, 200n],
      C: [-100n, -200n],
    });

    const { somas } = treinaCampo(totais, Vector.of([100n, 200n]), []);

    const escrita = (soma: Summation<string>) => (soma.negative ? "−" : "") + [...soma.terms].sort().join(" + ");
    expect(somas.slice(0, 3).map(escrita).sort()).toEqual(["A", "A + B + C", "B"]);
    expect(somas.slice(3).map(escrita)).toEqual(["−C"]);
  });

  it("não dá soma quando nem o campo nem o oposto dele batem", () => {
    expect(treinaCampo(verbas({ Q001: [1000n, 1100n] }), Vector.of([500n, 1100n]), []).somas).toEqual([]);
  });

  it("para a busca no teto de 50 somas, e avisa", () => {
    const totais = verbas(Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`Q${100 + i}`, [100n]])));

    const { somas, incompleta } = treinaCampo(totais, Vector.of([100n]), []);

    expect(somas).toHaveLength(50);
    expect(incompleta).toBe(true);
  });
});

// inventado: o salário Q001 e o desconto do imposto Q900; o 13º Q130 só no segundo exemplo
const EXEMPLOS: Exemplo[] = [
  {
    verbas: new Map([["Q001", 120000n], ["Q900", -27000n]]),
    campos: new Map([
      ["tributaveis.totalDosRendimentos", 120000n], ["tributaveis.impostoRetido", 27000n], ["exclusivos.decimoTerceiro", 0n],
    ]),
  },
  {
    verbas: new Map([["Q001", 110000n], ["Q130", 10000n], ["Q900", -25000n]]),
    campos: new Map([
      ["tributaveis.totalDosRendimentos", 110000n], ["tributaveis.impostoRetido", 25000n],
      ["exclusivos.decimoTerceiro", 10000n],
    ]),
  },
];

describe("treina", () => {
  it("treina a soma de cada campo nos exemplos", () => {
    const somas = treina(EXEMPLOS);

    expect(somas.get("tributaveis.totalDosRendimentos")?.somas).toEqual([new Summation(false, ["Q001"])]);
    expect(somas.get("tributaveis.impostoRetido")?.somas).toEqual([new Summation(true, ["Q900"])]);
    expect(somas.get("exclusivos.decimoTerceiro")?.somas).toEqual([new Summation(false, ["Q130"])]);
  });

  it("dá as somas da melhor para a pior: menos verbas, depois verbas em mais exemplos, depois os códigos", () => {
    // A e B estão nos dois exemplos; C só no primeiro, D só no segundo; E e X empatam em tudo, menos no código
    const exemplos: Exemplo[] = [
      {
        verbas: new Map([["X", 100n], ["E", 100n], ["C", 100n], ["B", 50n], ["A", 50n]]),
        campos: new Map([["tributaveis.totalDosRendimentos", 100n]]),
      },
      {
        verbas: new Map([["X", 200n], ["E", 200n], ["D", 200n], ["B", 100n], ["A", 100n]]),
        campos: new Map([["tributaveis.totalDosRendimentos", 200n]]),
      },
    ];

    const somas = treina(exemplos).get("tributaveis.totalDosRendimentos")?.somas ?? [];

    expect(somas.map(soma => [...soma.terms].sort().join(" + "))).toEqual(["E", "X", "A + B", "C + D"]);
  });

  it("não aceita soma com um par neutro inteiro em todos os exemplos", () => {
    const exemplos: Exemplo[] = [1000n, 2000n].map(salario => ({
      verbas: new Map([["Q001", salario], ["MO03", 500n], ["MZ03", -500n]]),
      campos: new Map([["tributaveis.totalDosRendimentos", salario]]),
    }));

    expect(treina(exemplos).get("tributaveis.totalDosRendimentos")?.somas).toEqual([new Summation(false, ["Q001"])]);
  });

  it("aceita o par que não zera em algum exemplo", () => {
    const exemplos: Exemplo[] = [
      { verbas: new Map([["Q001", 1000n], ["MO03", 500n], ["MZ03", -500n]]), campos: new Map([["tributaveis.totalDosRendimentos", 1000n]]) },
      { verbas: new Map([["Q001", 2000n], ["MO03", 500n], ["MZ03", -400n]]), campos: new Map([["tributaveis.totalDosRendimentos", 2100n]]) },
    ];

    const somas = treina(exemplos).get("tributaveis.totalDosRendimentos")?.somas ?? [];

    expect(somas.map(soma => [...soma.terms].sort().join(" + "))).toEqual(["MO03 + MZ03 + Q001"]);
  });

  it("não dá soma ao campo que nenhum conjunto de verbas explica", () => {
    const errado = new Map([["tributaveis.totalDosRendimentos", 999n]]);
    const exemplos = EXEMPLOS.map((e, i) => i === 1 ? { ...e, campos: errado } : e);

    expect(treina(exemplos).get("tributaveis.totalDosRendimentos")?.somas).toEqual([]);
  });

  it("não dá soma ao campo que algum exemplo não leu", () => {
    expect(treina(EXEMPLOS).get("isentos.molestiaGrave")?.somas).toEqual([]);
  });

  it("não dá soma ao campo zerado em todo exemplo", () => {
    const exemplos = EXEMPLOS.map(e => ({ ...e, campos: new Map([...e.campos, ["isentos.jurosDeMora", 0n]]) }));

    expect(treina(exemplos).get("isentos.jurosDeMora")?.somas).toEqual([]);
  });

  it("não treina nada sem exemplo", () => {
    expect([...treina([]).values()].every(({ somas }) => somas.length === 0)).toBe(true);
  });
});
