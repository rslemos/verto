import { TestBed } from "@angular/core/testing";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { DbRow } from "../../../../../../electron/api";
import { bancoNaJanela } from "../../../../../../testing/banco";
import { documentoDeTeste } from "../../../../../../testing/documento";
import { INFORME } from "../../../../../../testing/informe";
import { EstencilInformeRendimentosBndesIn2060 } from "./informe-rendimentos-in2060";

describe("EstencilInformeRendimentosBndesIn2060", () => {
  let consulta: (sql: string) => Promise<DbRow[]>;
  let informe: EstencilInformeRendimentosBndesIn2060;

  beforeEach(async () => {
    consulta = await bancoNaJanela();
    informe = TestBed.runInInjectionContext(() => new EstencilInformeRendimentosBndesIn2060());
  });

  it("grava o arquivo e o extraído", async () => {
    await informe.salva(documentoDeTeste("x", "informe.pdf"), INFORME, {});

    expect(await consulta("SELECT nome, estencil FROM arquivo")).toEqual([
      { nome: "informe.pdf", estencil: "informe-rendimentos-bndes-in2060" },
    ]);
    const [linha] = await consulta("SELECT json_extraido FROM arquivo_informe_rendimentos_bndes_in2060");
    expect(JSON.parse(String(linha?.["json_extraido"]))).toEqual(JSON.parse(JSON.stringify(INFORME)));
  });

});
