import { TestBed } from "@angular/core/testing";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { DbRow } from "../../../../../../electron/api";
import { bancoNaJanela } from "../../../../../../testing/banco";
import { documentoDeTeste } from "../../../../../../testing/documento";
import { INFORME_IN1682 } from "../../../../../../testing/informe";
import { EstencilInformeRendimentosBndesIn1682 } from "./informe-rendimentos-in1682";

describe("EstencilInformeRendimentosBndesIn1682", () => {
  let consulta: (sql: string) => Promise<DbRow[]>;
  let informe: EstencilInformeRendimentosBndesIn1682;

  beforeEach(async () => {
    consulta = await bancoNaJanela();
    informe = TestBed.runInInjectionContext(() => new EstencilInformeRendimentosBndesIn1682());
  });

  it("grava o arquivo e o extraído", async () => {
    await informe.salva(documentoDeTeste("x", "informe.pdf"), INFORME_IN1682, {});

    expect(await consulta("SELECT nome, estencil FROM arquivo")).toEqual([
      { nome: "informe.pdf", estencil: "informe-rendimentos-bndes-in1682" },
    ]);
    const [linha] = await consulta("SELECT json_extraido FROM arquivo_informe_rendimentos_bndes_in1682");
    expect(JSON.parse(String(linha?.["json_extraido"]))).toEqual(JSON.parse(JSON.stringify(INFORME_IN1682)));
  });

  it("grava o informe líquido: o ano-calendário e o CNPJ da fonte pagadora", async () => {
    await informe.salva(documentoDeTeste("x", "informe.pdf"), INFORME_IN1682, {});

    expect(await consulta("SELECT ano_calendario, cnpj FROM informe_rendimentos_irpf")).toEqual([
      { ano_calendario: 2026, cnpj: "00.000.000/0001-00" },
    ]);
  });

  it("grava um registro por item dos quadros 3 a 5, no campo do informe sem leiaute", async () => {
    await informe.salva(documentoDeTeste("x", "informe.pdf"), INFORME_IN1682, {});

    const campos = await consulta(
      "SELECT campo, CAST(valor AS VARCHAR(20)) AS valor FROM informe_rendimentos_irpf_campo ORDER BY campo",
    );
    expect(campos).toHaveLength(5 + 7 + 3);
    expect(campos).toContainEqual({ campo: "tributaveis.totalDosRendimentos", valor: "120000.00" });
    expect(campos).toContainEqual({ campo: "isentos.outros", valor: "1200.00" });
    expect(campos).toContainEqual({ campo: "isentos.aposentadoria65AnosComDecimoTerceiro", valor: "0.00" });
    expect(campos).toContainEqual({ campo: "exclusivos.impostoRetidoSobreODecimoTerceiro", valor: "2500.00" });
  });
});
