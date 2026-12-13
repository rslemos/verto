import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ESTENCEIS } from "./estenceis";
import type { Extraido } from "./estenceis";
import { Pipeline } from "./pipeline";

describe("Pipeline", () => {
  it("deixa com o estêncil zero um arquivo que nenhum outro estêncil reconhece", async () => {
    const extraido = await new Pipeline<Extraido>(ESTENCEIS).extrai(new File(["só texto"], "nota.txt"));
    expect(extraido.estencilId).toBe("zero");
  });
});
