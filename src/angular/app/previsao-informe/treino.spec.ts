import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Summation } from "../subset-sum/summation";
import { treinaCampo } from "./treino";

// as verbas pelo código, com o total de cada ano
function verbas(totais: { readonly [codigo: string]: readonly bigint[] }): Map<string, readonly bigint[]> {
  return new Map(Object.entries(totais));
}

describe("treinaCampo", () => {
  it("dá o campo pela soma das verbas", () => {
    const totais = verbas({
      Q001: [1000n, 1100n],
      Q900: [-100n, -110n],
    });

    expect(treinaCampo(totais, [1000n, 1100n])).toEqual(new Summation(false, ["Q001"]));
  });

  it("dá o campo feito de descontos pela soma negativa", () => {
    const totais = verbas({
      Q001: [1000n, 1100n],
      Q900: [-100n, -110n],
      Q901: [-20n, -30n],
    });

    const soma = treinaCampo(totais, [120n, 140n]);

    expect(soma?.negative).toBe(true);
    expect(new Set(soma?.terms)).toEqual(new Set(["Q900", "Q901"]));
  });

  it("não dá soma quando nem o campo nem o oposto dele batem", () => {
    expect(treinaCampo(verbas({ Q001: [1000n, 1100n] }), [500n, 1100n])).toBeUndefined();
  });
});
