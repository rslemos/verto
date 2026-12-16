import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { inedito } from "./arquivo";

describe("inedito", () => {
  it("deixa salvar o arquivo nunca importado", () => {
    expect(inedito({ estencilId: "zero", confianca: 0 })).toBe(true);
  });

  it("recusa o duplicado, com a data, a hora e o estêncil da importação", () => {
    const importado = { quando: new Date(2026, 2, 20, 14, 3), estencilId: "pagamento-bndes" };

    expect(inedito({ estencilId: "pagamento-bndes", confianca: 1, importado })).toEqual({
      motivo: "duplicado",
      mensagem: "Arquivo já importado em 20/03/2026 às 14:03, pelo estêncil pagamento-bndes.",
    });
  });
});
