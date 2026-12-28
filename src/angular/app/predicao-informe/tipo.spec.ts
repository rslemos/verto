import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { contaTipos } from "./tipo";

describe("contaTipos", () => {
  it("põe os tipos na ordem da tela, qualquer que seja a ordem de chegada", () => {
    const quantos = new Map<string | undefined, number>([
      ["plr", 1], ["decimo-terceiro", 1], ["ferias", 1], ["adiantamento", 11], ["mensal", 12],
    ]);

    expect(contaTipos(quantos)).toBe("12× mensal · 11× adiantamento · 1× férias · 1× 13º · 1× PLR");
  });

  it("junta em outros os tipos sem grupo próprio, antes do sem tipo", () => {
    const quantos = new Map<string | undefined, number>([[undefined, 2], ["outros", 1], ["mensal", 12]]);

    expect(contaTipos(quantos)).toBe("12× mensal · 1× outros · 2× sem tipo");
  });
});
