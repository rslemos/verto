import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { aviso } from "./aviso";
import { identidade } from "./aviso";
import type { Formula } from "./formula";
import type { CampoPredito } from "./predicao";

const Q500: Formula = { sinal: -1n, codigos: ["Q500"] };
const Q500_Q501: Formula = { sinal: -1n, codigos: ["Q501", "Q500"] };

function campo(...formulas: Formula[]): CampoPredito {
  return {
    campo: "tributaveis.previdenciaComplementar",
    incompleta: false,
    semFormula: undefined,
    anos: [],
    solucoes: formulas.map(formula => ({
      formula, calculado: new Map(), parcelas: new Map(), foraDaCurva: [], erro: 0n, neutros: [],
    })),
  };
}

describe("identidade", () => {
  it("não depende da ordem das verbas", () => {
    expect(identidade({ sinal: -1n, codigos: ["Q500", "Q501"] })).toBe(identidade(Q500_Q501));
  });

  it("separa a fórmula do seu oposto", () => {
    expect(identidade({ sinal: 1n, codigos: ["Q500"] })).not.toBe(identidade(Q500));
  });
});

describe("aviso", () => {
  it("não avisa nada no primeiro aprendizado", () => {
    expect(aviso(campo(Q500), undefined)).toBeUndefined();
  });

  it("não avisa nada quando a melhor solução segue a mesma", () => {
    expect(aviso(campo(Q500, Q500_Q501), { melhor: identidade(Q500), escolhida: undefined })).toBeUndefined();
  });

  it("avisa que a fórmula mudou quando o usuário não escolheu e a melhor é outra", () => {
    expect(aviso(campo(Q500_Q501, Q500), { melhor: identidade(Q500), escolhida: undefined })).toBe("mudou");
  });

  it("avisa que há solução melhor quando a escolha segue valendo e a melhor é outra", () => {
    const visto = { melhor: identidade(Q500), escolhida: identidade(Q500) };
    expect(aviso(campo(Q500_Q501, Q500), visto)).toBe("ha-melhor");
  });

  it("não avisa nada quando a escolha do usuário virou a melhor", () => {
    const visto = { melhor: identidade(Q500), escolhida: identidade(Q500_Q501) };
    expect(aviso(campo(Q500_Q501, Q500), visto)).toBeUndefined();
  });

  it("avisa que a escolha deixou de valer quando a solução escolhida sumiu", () => {
    const visto = { melhor: identidade(Q500), escolhida: identidade(Q500_Q501) };
    expect(aviso(campo(Q500), visto)).toBe("deixou-de-valer");
  });
});
