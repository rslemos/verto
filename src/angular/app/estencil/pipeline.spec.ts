import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { extrai } from "./pipeline";

describe("extrai", () => {
  it("deixa com o estêncil zero um arquivo que nenhum outro estêncil reconhece", async () => {
    const extraido = await extrai(new File(["só texto"], "nota.txt"));
    expect(extraido.estencilId).toBe("zero");
  });
});
