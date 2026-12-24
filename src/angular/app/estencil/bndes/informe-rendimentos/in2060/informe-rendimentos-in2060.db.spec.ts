import { TestBed } from "@angular/core/testing";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { DbRow } from "../../../../../../electron/api";
import { bancoNaJanela } from "../../../../../../testing/banco";
import { documentoDeTeste } from "../../../../../../testing/documento";
import { INFORME_IN2060 } from "../../../../../../testing/informe";
import { EstencilInformeRendimentosBndesIn2060 } from "./informe-rendimentos-in2060";

describe("EstencilInformeRendimentosBndesIn2060", () => {
  let consulta: (sql: string) => Promise<DbRow[]>;
  let informe: EstencilInformeRendimentosBndesIn2060;

  beforeEach(async () => {
    consulta = await bancoNaJanela();
    informe = TestBed.runInInjectionContext(() => new EstencilInformeRendimentosBndesIn2060());
  });

  it("grava o arquivo e o extraído", async () => {
    await informe.salva(documentoDeTeste("x", "informe.pdf"), INFORME_IN2060, {});

    expect(await consulta("SELECT nome, estencil FROM arquivo")).toEqual([
      { nome: "informe.pdf", estencil: "informe-rendimentos-bndes-in2060" },
    ]);
    const [linha] = await consulta("SELECT json_extraido FROM arquivo_informe_rendimentos_bndes_in2060");
    expect(JSON.parse(String(linha?.["json_extraido"]))).toEqual(JSON.parse(JSON.stringify(INFORME_IN2060)));
  });

  it("grava o informe líquido: o ano-calendário e o CNPJ da fonte pagadora", async () => {
    await informe.salva(documentoDeTeste("x", "informe.pdf"), INFORME_IN2060, {});

    expect(await consulta("SELECT ano_calendario, cnpj FROM informe_rendimentos_irpf")).toEqual([
      { ano_calendario: 2026, cnpj: "00.000.000/0001-00" },
    ]);
  });

  it("grava um registro por item dos quadros 3 a 5, no campo do informe sem leiaute", async () => {
    await informe.salva(documentoDeTeste("x", "informe.pdf"), INFORME_IN2060, {});

    const campos = await consulta(
      "SELECT campo, CAST(valor AS VARCHAR(20)) AS valor FROM informe_rendimentos_irpf_campo ORDER BY campo",
    );
    expect(campos).toHaveLength(5 + 9 + 3);
    expect(campos).toContainEqual({ campo: "tributaveis.totalDosRendimentos", valor: "120000.00" });
    expect(campos).toContainEqual({ campo: "isentos.outros", valor: "1200.00" });
    expect(campos).toContainEqual({ campo: "isentos.aposentadoria65AnosSemDecimoTerceiro", valor: "0.00" });
    expect(campos).toContainEqual({ campo: "exclusivos.impostoRetidoSobreODecimoTerceiro", valor: "2500.00" });
  });
});
