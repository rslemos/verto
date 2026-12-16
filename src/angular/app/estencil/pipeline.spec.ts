import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { documentoDeTeste } from "../../../testing/documento";
import type { Documento } from "./documento";
import { ESTENCEIS } from "./estenceis";
import type { Badge } from "./estencil";
import type { DadosExtraidos } from "./estencil";
import type { Estencil } from "./estencil";
import type { Final } from "./estencil";
import type { Ficha } from "./ficha";
import type { Sessao } from "./ficha";
import { Pipeline } from "./pipeline";
import { EstencilZero } from "./zero/zero";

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

/**
 * Como o zero, fica com o arquivo só sem vencedor; com `sempre`, como a ofuscadora, fica com todo arquivo.
 * Anota o badge de cada vencedor recebido.
 */
class FinalFalso implements Final {
  readonly id = "final";
  readonly badge = { texto: "final" };
  readonly nome = { singular: "final", plural: "finais" };
  readonly salvo = "finalizado";
  readonly vencedores: (string | undefined)[] = [];

  constructor(private readonly sempre = false) {}

  async finaliza(documento: Documento, vencedor: Ficha | undefined, sessao: Sessao): Promise<Ficha> {
    this.vencedores.push(vencedor?.badge.texto);
    if (vencedor && !this.sempre) return vencedor;
    return sessao.abreFicha({ estencilId: this.id, confianca: 0 }, documento);
  }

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
    const pipeline = new Pipeline(estenceis, new FinalFalso());
    expect((await pipeline.extrai(documento)).badge.texto).toBe("b");
  });

  it("no empate, fica com o estêncil que vem primeiro na lista", async () => {
    const pipeline = new Pipeline([new EstencilFalso("a", 0.5), new EstencilFalso("b", 0.5)], new FinalFalso());
    expect((await pipeline.extrai(documento)).badge.texto).toBe("a");
  });

  it("passa por cima do estêncil que não reconhece o arquivo", async () => {
    const pipeline = new Pipeline([new EstencilFalso("a"), new EstencilFalso("b", 0)], new FinalFalso());
    expect((await pipeline.extrai(documento)).badge.texto).toBe("b");
  });

  it("deixa com o final o arquivo que nenhum estêncil reconhece", async () => {
    const final = new FinalFalso();
    const pipeline = new Pipeline([new EstencilFalso("a"), new EstencilFalso("b")], final);
    expect((await pipeline.extrai(documento)).badge.texto).toBe("final");
    expect(final.vencedores).toEqual([undefined]);
  });

  it("passa ao final a ficha do vencedor, e o final pode ficar com o arquivo", async () => {
    const final = new FinalFalso(true);
    const pipeline = new Pipeline([new EstencilFalso("a", 0.2), new EstencilFalso("b", 0.9)], final);
    expect((await pipeline.extrai(documento)).badge.texto).toBe("final");
    expect(final.vencedores).toEqual(["b"]);
  });

  it("fica com o estêncil que reconhece, mesmo sem nenhuma confiança, e não com o final", async () => {
    const pipeline = new Pipeline([new EstencilFalso("a", 0)], new FinalFalso());
    expect((await pipeline.extrai(documento)).badge.texto).toBe("a");
  });

  it("deixa com o estêncil zero um arquivo que nenhum outro estêncil reconhece", async () => {
    const zero = TestBed.runInInjectionContext(() => new EstencilZero());
    const ficha = await new Pipeline(TestBed.inject(ESTENCEIS), zero).extrai(documento);
    expect(ficha.badge.texto).toBe("Não reconhecido");
  });

  it("deixa com o vencedor o arquivo que algum estêncil reconhece, mesmo com o estêncil zero", async () => {
    const zero = TestBed.runInInjectionContext(() => new EstencilZero());
    const ficha = await new Pipeline([new EstencilFalso("a", 0)], zero).extrai(documento);
    expect(ficha.badge.texto).toBe("a");
  });
});
