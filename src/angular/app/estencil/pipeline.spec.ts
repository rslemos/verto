import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Documento } from "./documento";
import { ESTENCEIS } from "./estenceis";
import type { Badge } from "./estencil";
import type { DadosExtraidos } from "./estencil";
import type { Estencil } from "./estencil";
import type { Substituto } from "./estencil";
import { Pipeline } from "./pipeline";
import { EstencilZero } from "./zero";

/** Reconhece qualquer arquivo com a confiança dada, ou nenhum, sem olhar o documento. */
class EstencilFalso implements Estencil {
  readonly badge: Badge;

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

class SubstitutoFalso implements Substituto {
  readonly id = "substituto";
  readonly badge = { texto: "substituto" };

  async tentaExtrair(): Promise<DadosExtraidos> {
    return { estencilId: this.id, confianca: 0 };
  }

  complementoInicial(): object {
    return {};
  }

  async formulario(): Promise<never> {
    throw new Error("o Pipeline não apresenta fichas");
  }

  async salva(): Promise<void> {}
}

const substituto = new SubstitutoFalso();
const arquivo = new File(["só texto"], "nota.txt");
const documento: Documento = { comoBlob: () => arquivo, comoPdf: async () => undefined };

describe("Pipeline", () => {
  it("fica com o estêncil de maior confiança", async () => {
    const estenceis = [new EstencilFalso("a", 0.2), new EstencilFalso("b", 0.9), new EstencilFalso("c", 0.5)];
    const pipeline = new Pipeline(estenceis, substituto);
    expect((await pipeline.extrai(documento)).badge.texto).toBe("b");
  });

  it("no empate, fica com o estêncil que vem primeiro na lista", async () => {
    const pipeline = new Pipeline([new EstencilFalso("a", 0.5), new EstencilFalso("b", 0.5)], substituto);
    expect((await pipeline.extrai(documento)).badge.texto).toBe("a");
  });

  it("passa por cima do estêncil que não reconhece o arquivo", async () => {
    const pipeline = new Pipeline([new EstencilFalso("a"), new EstencilFalso("b", 0)], substituto);
    expect((await pipeline.extrai(documento)).badge.texto).toBe("b");
  });

  it("deixa com o substituto o arquivo que nenhum estêncil reconhece", async () => {
    const pipeline = new Pipeline([new EstencilFalso("a"), new EstencilFalso("b")], substituto);
    expect((await pipeline.extrai(documento)).badge.texto).toBe("substituto");
  });

  it("fica com o estêncil que reconhece, mesmo sem nenhuma confiança, e não com o substituto", async () => {
    const pipeline = new Pipeline([new EstencilFalso("a", 0)], substituto);
    expect((await pipeline.extrai(documento)).badge.texto).toBe("a");
  });

  it("deixa com o estêncil zero um arquivo que nenhum outro estêncil reconhece", async () => {
    const zero = TestBed.runInInjectionContext(() => new EstencilZero());
    const ficha = await new Pipeline(TestBed.inject(ESTENCEIS), zero).extrai(documento);
    expect(ficha.badge.texto).toBe("Não reconhecido");
  });
});
