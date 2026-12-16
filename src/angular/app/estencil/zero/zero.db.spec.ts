import { TestBed } from "@angular/core/testing";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { DbRow } from "../../../../electron/api";
import { bancoNaJanela } from "../../../../testing/banco";
import { documentoDeTeste } from "../../../../testing/documento";
import type { DadosExtraidosEstencilZero } from "./zero";
import { EstencilZero } from "./zero";

const EXTRAIDO: DadosExtraidosEstencilZero = { estencilId: "zero", confianca: 0 };

describe("EstencilZero", () => {
  let consulta: (sql: string) => Promise<DbRow[]>;
  let zero: EstencilZero;

  beforeEach(async () => {
    consulta = await bancoNaJanela();
    zero = TestBed.runInInjectionContext(() => new EstencilZero());
  });

  it("grava o arquivo, o conteúdo e a observação", async () => {
    const conteudo = new Uint8Array([0x25, 0x50, 0x44, 0x46]);
    const documento = documentoDeTeste(conteudo, "extrato.pdf", "application/pdf");

    await zero.salva(documento, EXTRAIDO, { observacao: "conferir saldo" });

    expect(await consulta("SELECT nome, tamanho, mimetype, estencil FROM arquivo")).toEqual([
      { nome: "extrato.pdf", tamanho: 4, mimetype: "application/pdf", estencil: "zero" },
    ]);
    expect(await consulta("SELECT dados FROM arquivo_conteudo")).toEqual([{ dados: Buffer.from(conteudo) }]);
    expect(await consulta("SELECT observacao FROM estencil_zero")).toEqual([{ observacao: "conferir saldo" }]);
  });

  it("grava observação em branco como nula", async () => {
    await zero.salva(documentoDeTeste("x", "a.pdf"), EXTRAIDO, { observacao: "  \n " });

    expect(await consulta("SELECT observacao FROM estencil_zero")).toEqual([{ observacao: null }]);
  });
});
