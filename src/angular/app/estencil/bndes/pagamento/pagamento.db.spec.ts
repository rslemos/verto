import { TestBed } from "@angular/core/testing";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { DbRow } from "../../../../../electron/api";
import { bancoNaJanela } from "../../../../../testing/banco";
import { documentoDeTeste } from "../../../../../testing/documento";
import { CONTRACHEQUE } from "../../../../../testing/contracheque";
import { EstencilPagamentoBndes } from "./pagamento";

describe("EstencilPagamentoBndes", () => {
  let consulta: (sql: string) => Promise<DbRow[]>;
  let pagamento: EstencilPagamentoBndes;

  beforeEach(async () => {
    consulta = await bancoNaJanela();
    pagamento = TestBed.runInInjectionContext(() => new EstencilPagamentoBndes());
  });

  it("grava o arquivo, o tipo e o extraído", async () => {
    await pagamento.salva(documentoDeTeste("x", "contracheque.pdf"), CONTRACHEQUE, { tipo: "mensal" });

    expect(await consulta("SELECT nome, estencil FROM arquivo")).toEqual([
      { nome: "contracheque.pdf", estencil: "pagamento-bndes" },
    ]);
    const [linha] = await consulta("SELECT tipo, json_extraido FROM estencil_pagamento_bndes");
    expect(linha?.["tipo"]).toBe("mensal");
    expect(JSON.parse(String(linha?.["json_extraido"]))).toEqual(JSON.parse(JSON.stringify(CONTRACHEQUE)));
  });

  it("grava o tipo como nulo quando o usuário não escolhe um tipo", async () => {
    await pagamento.salva(documentoDeTeste("x", "contracheque.pdf"), CONTRACHEQUE, { tipo: undefined });

    expect(await consulta("SELECT tipo FROM estencil_pagamento_bndes")).toEqual([{ tipo: null }]);
  });

  it("recusa um tipo de pagamento que não existe", async () => {
    await pagamento.salva(documentoDeTeste("x", "contracheque.pdf"), CONTRACHEQUE, { tipo: undefined });

    await expect(consulta("UPDATE estencil_pagamento_bndes SET tipo = 'bonus'")).rejects.toThrow();
  });
});
