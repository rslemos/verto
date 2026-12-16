import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { documentoDeTeste } from "../../../../testing/documento";
import { Sessao } from "../ficha";
import { EstencilZero } from "./zero";

const documento = documentoDeTeste("só texto", "nota.txt");

describe("EstencilZero como final", () => {
  it("fica com o arquivo que nenhum estêncil reconheceu", async () => {
    const zero = TestBed.runInInjectionContext(() => new EstencilZero());
    const ficha = await zero.finaliza(documento, undefined, new Sessao(zero));
    expect(ficha.badge.texto).toBe("Não reconhecido");
  });

  it("deixa com o melhor o arquivo que algum estêncil reconheceu", async () => {
    const zero = TestBed.runInInjectionContext(() => new EstencilZero());
    const melhor = new Sessao(zero).abreFicha({ estencilId: "zero", confianca: 0 }, documento);
    expect(await zero.finaliza(documento, melhor, new Sessao(zero))).toBe(melhor);
  });
});
