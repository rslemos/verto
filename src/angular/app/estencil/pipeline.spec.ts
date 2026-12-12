import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { DocumentoAberto } from "./documento";
import { extrai } from "./pipeline";

describe("extrai", () => {
  it("deixa com o estêncil zero um arquivo que nenhum outro estêncil reconhece", async () => {
    await using documento = new DocumentoAberto(new File(["só texto"], "nota.txt"));
    const extraido = await extrai(documento);
    expect(extraido.estencilId).toBe("zero");
  });
});
