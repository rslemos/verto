import { TestBed } from "@angular/core/testing";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { DbRow } from "../../../../../electron/api";
import { bancoNaJanela } from "../../../../../testing/banco";
import { documentoDeTeste } from "../../../../../testing/documento";
import { FERIAS } from "../../../../../testing/ferias";
import { EstencilFeriasBndes } from "./ferias";

describe("EstencilFeriasBndes", () => {
  let consulta: (sql: string) => Promise<DbRow[]>;
  let ferias: EstencilFeriasBndes;

  beforeEach(async () => {
    consulta = await bancoNaJanela();
    ferias = TestBed.runInInjectionContext(() => new EstencilFeriasBndes());
  });

  it("grava o arquivo e o extraído", async () => {
    await ferias.salva(documentoDeTeste("x", "ferias.pdf"), FERIAS, {});

    expect(await consulta("SELECT nome, estencil FROM arquivo")).toEqual([
      { nome: "ferias.pdf", estencil: "ferias-bndes" },
    ]);
    const [linha] = await consulta("SELECT json_extraido FROM arquivo_ferias_bndes");
    expect(JSON.parse(String(linha?.["json_extraido"]))).toEqual(JSON.parse(JSON.stringify(FERIAS)));
  });

  it("grava o pagamento líquido como férias, sem competência", async () => {
    await ferias.salva(documentoDeTeste("x", "ferias.pdf"), FERIAS, {});

    expect(await consulta(
      "SELECT tipo, CAST(data_credito AS VARCHAR(10)) AS data_credito, competencia FROM pagamento_bndes",
    )).toEqual([{ tipo: "ferias", data_credito: "2026-01-30", competencia: null }]);
  });

  it("grava as rubricas líquidas, com o desconto negativo", async () => {
    await ferias.salva(documentoDeTeste("x", "ferias.pdf"), FERIAS, {});

    expect(await consulta(
      "SELECT linha, codigo, CAST(quantidade AS VARCHAR(20)) AS quantidade, CAST(valor AS VARCHAR(20)) AS valor"
      + " FROM pagamento_bndes_rubrica ORDER BY linha",
    )).toEqual([
      { linha: 1, codigo: "Q100", quantidade: "20.00", valor: "3000.00" },
      { linha: 2, codigo: "Q900", quantidade: null, valor: "-400.00" },
    ]);
  });

  it("grava os totais líquidos com os mesmos nomes do contracheque", async () => {
    await ferias.salva(documentoDeTeste("x", "ferias.pdf"), FERIAS, {});

    expect(await consulta(
      "SELECT nome, CAST(valor AS VARCHAR(20)) AS valor FROM pagamento_bndes_total ORDER BY nome",
    )).toEqual([
      { nome: "descontos", valor: "400.00" },
      { nome: "liquido", valor: "2600.00" },
      { nome: "proventos", valor: "3000.00" },
    ]);
  });
});
