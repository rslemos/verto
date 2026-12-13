import { TestBed } from "@angular/core/testing";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { DbRow } from "../../electron/api";
import { bancoNaJanela } from "../../testing/banco";
import { FERIAS } from "../../testing/ferias";
import { Arquivos } from "./arquivos";

describe("Arquivos", () => {
  let consulta: (sql: string) => Promise<DbRow[]>;
  let arquivos: Arquivos;

  beforeEach(async () => {
    consulta = await bancoNaJanela();
    arquivos = TestBed.inject(Arquivos);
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
