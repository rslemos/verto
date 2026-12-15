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
    const [linha] = await consulta("SELECT json_extraido FROM estencil_ferias_bndes");
    expect(JSON.parse(String(linha?.["json_extraido"]))).toEqual(JSON.parse(JSON.stringify(FERIAS)));
  });
});
