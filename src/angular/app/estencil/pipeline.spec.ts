import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ESTENCEIS } from "./estenceis";
import type { Extraido } from "./estenceis";
import type { DadosExtraidos } from "./estencil";
import type { Estencil } from "./estencil";
import { Pipeline } from "./pipeline";

/** Reconhece qualquer arquivo com a confiança dada, ou nenhum, sem olhar o documento. */
class EstencilFalso implements Estencil {
  constructor(readonly id: string, private readonly confianca?: number) {}

  async tentaExtrair(): Promise<DadosExtraidos | undefined> {
    return this.confianca === undefined ? undefined : { estencilId: this.id, confianca: this.confianca };
  }
}

const arquivo = new File(["só texto"], "nota.txt");

describe("Pipeline", () => {
  it("fica com o estêncil de maior confiança", async () => {
    const pipeline = new Pipeline([new EstencilFalso("a", 0.2), new EstencilFalso("b", 0.9), new EstencilFalso("c", 0.5)]);
    expect((await pipeline.extrai(arquivo)).estencilId).toBe("b");
  });

  it("no empate, fica com o estêncil que vem primeiro na lista", async () => {
    const pipeline = new Pipeline([new EstencilFalso("a", 0.5), new EstencilFalso("b", 0.5)]);
    expect((await pipeline.extrai(arquivo)).estencilId).toBe("a");
  });

  it("passa por cima do estêncil que não reconhece o arquivo", async () => {
    const pipeline = new Pipeline([new EstencilFalso("a"), new EstencilFalso("b", 0)]);
    expect((await pipeline.extrai(arquivo)).estencilId).toBe("b");
  });

  it("falha quando nenhum estêncil reconhece o arquivo", async () => {
    const pipeline = new Pipeline([new EstencilFalso("a"), new EstencilFalso("b")]);
    await expect(pipeline.extrai(arquivo)).rejects.toThrow("nota.txt");
  });

  it("deixa com o estêncil zero um arquivo que nenhum outro estêncil reconhece", async () => {
    const extraido = await new Pipeline<Extraido>(ESTENCEIS).extrai(arquivo);
    expect(extraido.estencilId).toBe("zero");
  });
});
