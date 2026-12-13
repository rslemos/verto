import { TestBed } from "@angular/core/testing";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { DbRow } from "../../electron/api";
import { bancoNaJanela } from "../../testing/banco";
import { CONTRACHEQUE } from "../../testing/contracheque";
import { FERIAS } from "../../testing/ferias";
import { Arquivos } from "./arquivos";

describe("Arquivos", () => {
  let consulta: (sql: string) => Promise<DbRow[]>;
  let arquivos: Arquivos;

  beforeEach(async () => {
    consulta = await bancoNaJanela();
    arquivos = TestBed.inject(Arquivos);
  });

  it("grava o arquivo, o tipo e o extraído do pagamento do BNDES", async () => {
    await arquivos.salvaEstencilPagamentoBndes(new File(["x"], "contracheque.pdf"), CONTRACHEQUE, "mensal");

    expect(await consulta("SELECT nome, estencil FROM arquivo")).toEqual([
      { nome: "contracheque.pdf", estencil: "pagamento-bndes" },
    ]);
    const [linha] = await consulta("SELECT tipo, json_extraido FROM estencil_pagamento_bndes");
    expect(linha?.["tipo"]).toBe("mensal");
    expect(JSON.parse(String(linha?.["json_extraido"]))).toEqual(JSON.parse(JSON.stringify(CONTRACHEQUE)));
  });

  it("grava o pagamento sem tipo quando ninguém o informa", async () => {
    await arquivos.salvaEstencilPagamentoBndes(new File(["x"], "contracheque.pdf"), CONTRACHEQUE, undefined);

    expect(await consulta("SELECT tipo FROM estencil_pagamento_bndes")).toEqual([{ tipo: null }]);
  });

  it("recusa um tipo de pagamento que não existe", async () => {
    await arquivos.salvaEstencilPagamentoBndes(new File(["x"], "contracheque.pdf"), CONTRACHEQUE, undefined);

    await expect(consulta("UPDATE estencil_pagamento_bndes SET tipo = 'bonus'")).rejects.toThrow();
  });

  it("grava o arquivo e o extraído das férias do BNDES", async () => {
    await arquivos.salvaEstencilFeriasBndes(new File(["x"], "ferias.pdf"), FERIAS);

    expect(await consulta("SELECT nome, estencil FROM arquivo")).toEqual([
      { nome: "ferias.pdf", estencil: "ferias-bndes" },
    ]);
    const [linha] = await consulta("SELECT json_extraido FROM estencil_ferias_bndes");
    expect(JSON.parse(String(linha?.["json_extraido"]))).toEqual(JSON.parse(JSON.stringify(FERIAS)));
  });
});
