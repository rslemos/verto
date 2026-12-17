import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { documentoDeTeste } from "../../../testing/documento";
import { ESTENCEIS } from "./estenceis";
import type { Badge } from "./estencil";
import type { DadosExtraidos } from "./estencil";
import type { Estencil } from "./estencil";
import { Pipeline } from "./pipeline";

/** Reconhece qualquer arquivo com a confiança dada, ou nenhum, sem olhar o documento. */
class EstencilFalso implements Estencil {
  readonly badge: Badge;
  readonly nome = { singular: "falso", plural: "falsos" };

  constructor(readonly id: string, private readonly confianca?: number) {
    this.badge = { texto: id };
  }

  async tentaExtrair(): Promise<DadosExtraidos | undefined> {
    return this.confianca === undefined ? undefined : { estencilId: this.id, confianca: this.confianca };
  }

  // só para cumprir a interface Estencil: o teste do Pipeline não usa estes métodos
  complementoInicial(): object {
    return {};
  }

  async formulario(): Promise<never> {
    throw new Error("o Pipeline não apresenta fichas");
  }

  async salva(): Promise<void> {}
}

const documento = documentoDeTeste("só texto", "nota.txt");

describe("Pipeline", () => {
  it("fica com o estêncil de maior confiança", async () => {
    const estenceis = [new EstencilFalso("a", 0.2), new EstencilFalso("b", 0.9), new EstencilFalso("c", 0.5)];
    expect((await new Pipeline(estenceis).extrai(documento))?.badge.texto).toBe("b");
  });

  it("no empate, fica com o estêncil que vem primeiro na lista", async () => {
    const pipeline = new Pipeline([new EstencilFalso("a", 0.5), new EstencilFalso("b", 0.5)]);
    expect((await pipeline.extrai(documento))?.badge.texto).toBe("a");
  });

  it("passa por cima do estêncil que não reconhece o arquivo", async () => {
    const pipeline = new Pipeline([new EstencilFalso("a"), new EstencilFalso("b", 0)]);
    expect((await pipeline.extrai(documento))?.badge.texto).toBe("b");
  });

  it("fica com o estêncil que reconhece, mesmo sem nenhuma confiança", async () => {
    expect((await new Pipeline([new EstencilFalso("a", 0)]).extrai(documento))?.badge.texto).toBe("a");
  });

  it("não devolve nada quando nenhum estêncil reconhece o arquivo", async () => {
    expect(await new Pipeline([new EstencilFalso("a"), new EstencilFalso("b")]).extrai(documento)).toBeUndefined();
  });

  it("não devolve nada para um arquivo que nenhum estêncil do app reconhece", async () => {
    expect(await new Pipeline(TestBed.inject(ESTENCEIS)).extrai(documento)).toBeUndefined();
  });
});
