import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Documento } from "./documento";
import { ESTENCEIS } from "./estenceis";
import type { Badge } from "./estencil";
import type { DadosExtraidos } from "./estencil";
import type { Estencil } from "./estencil";
import type { Final } from "./estencil";
import type { Marcas } from "./estencil";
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

  // um rótulo só, com o id do estêncil no texto
  marcas(): Marcas {
    return { rotulos: [{ texto: this.id, pagina: 1, x: 0, y: 0, largura: 10, altura: 10 }] };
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

/** Fica com o arquivo sem vencedor, como o zero; com sempre, fica com todo arquivo, como a ofuscadora. */
class FinalFalso implements Final {
  readonly id = "final";
  readonly badge = { texto: "final" };
  /** As marcas recebidas a cada documento: undefined quando não houve vencedor. */
  readonly vencedores: (Marcas | undefined)[] = [];

  constructor(private readonly sempre = false) {}

  tentaExtrair(documento: Documento, vencedor: undefined): Promise<DadosExtraidos>;
  tentaExtrair(documento: Documento, vencedor: Marcas): Promise<DadosExtraidos | undefined>;
  async tentaExtrair(_documento: Documento, vencedor: Marcas | undefined): Promise<DadosExtraidos | undefined> {
    this.vencedores.push(vencedor);
    return vencedor && !this.sempre ? undefined : { estencilId: this.id, confianca: 0 };
  }

  complementoInicial(): object {
    return {};
  }

  async formulario(): Promise<never> {
    throw new Error("o Pipeline não apresenta fichas");
  }

  async salva(): Promise<void> {}
}

const arquivo = new File(["só texto"], "nota.txt");

describe("Pipeline", () => {
  it("fica com o estêncil de maior confiança", async () => {
    const estenceis = [new EstencilFalso("a", 0.2), new EstencilFalso("b", 0.9), new EstencilFalso("c", 0.5)];
    const pipeline = new Pipeline(estenceis);
    expect((await pipeline.extrai(arquivo, new FinalFalso())).badge.texto).toBe("b");
  });

  it("no empate, fica com o estêncil que vem primeiro na lista", async () => {
    const pipeline = new Pipeline([new EstencilFalso("a", 0.5), new EstencilFalso("b", 0.5)]);
    expect((await pipeline.extrai(arquivo, new FinalFalso())).badge.texto).toBe("a");
  });

  it("passa por cima do estêncil que não reconhece o arquivo", async () => {
    const pipeline = new Pipeline([new EstencilFalso("a"), new EstencilFalso("b", 0)]);
    expect((await pipeline.extrai(arquivo, new FinalFalso())).badge.texto).toBe("b");
  });

  it("deixa com o final o arquivo que nenhum estêncil reconhece", async () => {
    const final = new FinalFalso();
    const pipeline = new Pipeline([new EstencilFalso("a"), new EstencilFalso("b")]);
    expect((await pipeline.extrai(arquivo, final)).badge.texto).toBe("final");
    expect(final.vencedores).toEqual([undefined]);
  });

  it("fica com o estêncil que reconhece, mesmo sem nenhuma confiança, e não com o final", async () => {
    const pipeline = new Pipeline([new EstencilFalso("a", 0)]);
    expect((await pipeline.extrai(arquivo, new FinalFalso())).badge.texto).toBe("a");
  });

  it("passa ao final as marcas do vencedor, e o final pode ficar com o arquivo", async () => {
    const final = new FinalFalso(true);
    const pipeline = new Pipeline([new EstencilFalso("a", 0.2), new EstencilFalso("b", 0.9)]);
    expect((await pipeline.extrai(arquivo, final)).badge.texto).toBe("final");
    expect(final.vencedores.map(m => m?.rotulos.map(r => r.texto))).toEqual([["b"]]);
  });

  it("deixa com o estêncil zero um arquivo que nenhum outro estêncil reconhece", async () => {
    const zero = TestBed.runInInjectionContext(() => new EstencilZero());
    const ficha = await new Pipeline(TestBed.inject(ESTENCEIS)).extrai(arquivo, zero);
    expect(ficha.badge.texto).toBe("Não reconhecido");
  });
});
