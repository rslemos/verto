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
    const [linha] = await consulta("SELECT tipo, json_extraido FROM arquivo_pagamento_bndes");
    expect(linha?.["tipo"]).toBe("mensal");
    expect(JSON.parse(String(linha?.["json_extraido"]))).toEqual(JSON.parse(JSON.stringify(CONTRACHEQUE)));
  });

  it("grava o pagamento líquido: o tipo, a data do crédito e a competência", async () => {
    await pagamento.salva(documentoDeTeste("x", "contracheque.pdf"), CONTRACHEQUE, { tipo: "mensal" });

    expect(await consulta(
      "SELECT tipo, CAST(data_credito AS VARCHAR(10)) AS data_credito, CAST(competencia AS VARCHAR(10)) AS competencia"
      + " FROM pagamento_bndes",
    )).toEqual([{ tipo: "mensal", data_credito: "2026-03-20", competencia: "2026-03-01" }]);
  });

  it("classifica no líquido as parcelas do 13º como décimo terceiro, e a gratificação como outros", async () => {
    await pagamento.salva(documentoDeTeste("a", "a.pdf"), CONTRACHEQUE, { tipo: "13-1a-parcela" });
    await pagamento.salva(documentoDeTeste("b", "b.pdf"), CONTRACHEQUE, { tipo: "13-diferenca" });
    await pagamento.salva(documentoDeTeste("c", "c.pdf"), CONTRACHEQUE, { tipo: "gratificacao" });

    expect(await consulta("SELECT tipo FROM pagamento_bndes ORDER BY id")).toEqual([
      { tipo: "decimo-terceiro" }, { tipo: "decimo-terceiro" }, { tipo: "outros" },
    ]);
  });

  it("grava as rubricas líquidas, com o desconto negativo", async () => {
    await pagamento.salva(documentoDeTeste("x", "contracheque.pdf"), CONTRACHEQUE, { tipo: "mensal" });

    expect(await consulta(
      "SELECT linha, codigo, descricao, CAST(valor AS VARCHAR(20)) AS valor FROM pagamento_bndes_rubrica ORDER BY linha",
    )).toEqual([
      { linha: 1, codigo: "Q001", descricao: "Salário", valor: "1000.00" },
      { linha: 2, codigo: "Q900", descricao: "Imposto de renda", valor: "-100.00" },
    ]);
  });

  it("grava os totais líquidos lidos, um registro por total", async () => {
    await pagamento.salva(documentoDeTeste("x", "contracheque.pdf"), CONTRACHEQUE, { tipo: "mensal" });

    expect(await consulta(
      "SELECT nome, CAST(valor AS VARCHAR(20)) AS valor FROM pagamento_bndes_total ORDER BY nome",
    )).toEqual([
      { nome: "base-fgts", valor: "1000.00" },
      { nome: "base-inss", valor: "1000.00" },
      { nome: "base-ir", valor: "1000.00" },
      { nome: "descontos", valor: "100.00" },
      { nome: "fgts-a-depositar", valor: "80.00" },
      { nome: "liquido", valor: "900.00" },
      { nome: "proventos", valor: "1000.00" },
      { nome: "remuneracao-contratual", valor: "1000.00" },
    ]);
  });

  it("grava o tipo como nulo quando o usuário não escolhe um tipo", async () => {
    await pagamento.salva(documentoDeTeste("x", "contracheque.pdf"), CONTRACHEQUE, { tipo: undefined });

    expect(await consulta("SELECT tipo FROM arquivo_pagamento_bndes")).toEqual([{ tipo: null }]);
    expect(await consulta("SELECT tipo FROM pagamento_bndes")).toEqual([{ tipo: null }]);
  });

  it("recusa um tipo de pagamento que não existe", async () => {
    await pagamento.salva(documentoDeTeste("x", "contracheque.pdf"), CONTRACHEQUE, { tipo: undefined });

    await expect(consulta("UPDATE arquivo_pagamento_bndes SET tipo = 'bonus'")).rejects.toThrow();
  });
});
