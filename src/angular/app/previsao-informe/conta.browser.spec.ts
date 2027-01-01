import { Component } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import type { Summation } from "../subset-sum/summation";
import type { PagamentoDoAcervo } from "./acervo-da-previsao";
import { Conta } from "./conta";
import type { AnoDaMatriz } from "./matriz";

// inventado
const ANOS: AnoDaMatriz[] = [
  {
    ano: 2026, papel: "previsao",
    somas: { ano: 2026, verbas: new Map([["Q900", -2000000n], ["Q901", -1000000n]]), campos: new Map() },
  },
  {
    ano: 2025, papel: "exemplo",
    somas: { ano: 2025, verbas: new Map([["Q900", -2700000n]]), campos: new Map([["tributaveis.impostoRetido", 2700000n]]) },
  },
  { ano: 2024, papel: "ignorado" },
];

@Component({
  imports: [Conta],
  template: `
    <app-conta-do-campo campo="tributaveis.impostoRetido" [soma]="soma" [anos]="anos" [descricoes]="descricoes"
      [pagamentos]="pagamentos"/>
  `,
})
class Hospedeiro {
  readonly soma: Summation<string> = { negative: true, terms: ["Q900", "Q901"] };
  readonly anos = ANOS;
  readonly descricoes = new Map([["Q900", "IMPOSTO DE RENDA"]]);
  readonly pagamentos: PagamentoDoAcervo[] = [
    { ano: 2026, tipo: "adiantamento", verbas: new Set(["Q901"]) },
    { ano: 2026, tipo: "mensal", verbas: new Set(["Q001", "Q900"]) },
    { ano: 2026, tipo: "mensal", verbas: new Set(["Q900", "Q901"]) },
    { ano: 2025, tipo: "sem-tipo", verbas: new Set(["Q900"]) },
    { ano: 2025, tipo: "ferias", verbas: new Set(["Q900"]) },
    { ano: 2025, tipo: "mensal", verbas: new Set(["Q001"]) },
    { ano: 2024, tipo: "mensal", verbas: new Set(["Q900"]) },
  ];
}

function monta() {
  const fixture = TestBed.createComponent(Hospedeiro);
  fixture.detectChanges();
  return page.elementLocator(fixture.nativeElement).getByRole("region", { name: "Conta de Imposto retido na fonte" });
}

/** O texto de cada célula da linha; os tipos de pagamento, um por linha na tela, saem separados por espaço. */
const celulas = (tela: ReturnType<typeof monta>, linha: RegExp) =>
  tela.getByRole("row", { name: linha }).getByRole("cell").elements()
    .map(celula => celula instanceof HTMLElement ? celula.innerText.trim().replace(/\s+/g, " ") : "");

describe("Conta", () => {
  it("mostra a fórmula inteira", async () => {
    const tela = monta();

    await expect.element(tela.getByText("Q900 + Q901", { exact: true })).toBeVisible();
  });

  it("mostra uma coluna por ano, inclusive o ignorado", async () => {
    const tela = monta();

    await expect.element(tela.getByRole("columnheader")).toHaveLength(4);
    await expect.element(tela.getByRole("columnheader", { name: "2024" })).toBeVisible();
  });

  it("mostra a descrição e o valor de cada verba, com o sinal da soma, e nada no ano sem a verba", async () => {
    const tela = monta();

    await expect.element(tela).toBeVisible();
    const [descricao, ...valores] = celulas(tela, /^Q900/);
    expect(descricao).toBe("IMPOSTO DE RENDA");
    expect(valores).toEqual([expect.stringMatching(/^20\.000,00/), expect.stringMatching(/^27\.000,00/), ""]);
    expect(celulas(tela, /^Q901/)).toEqual(["", expect.stringMatching(/^10\.000,00/), "", ""]);
  });

  it("mostra em quantos pagamentos de cada tipo a verba aparece em cada ano, menos no ano ignorado", async () => {
    const tela = monta();

    await expect.element(tela).toBeVisible();
    expect(celulas(tela, /^Q900/).slice(1)).toEqual(["20.000,00 2× mensal", "27.000,00 1× férias 1× sem tipo", ""]);
    expect(celulas(tela, /^Q901/).slice(1)).toEqual(["10.000,00 1× mensal 1× adiantamento", "", ""]);
  });

  it("soma as verbas de cada ano, ao lado do informe", async () => {
    const tela = monta();

    await expect.element(tela).toBeVisible();
    expect(celulas(tela, /^Soma/)).toEqual(["", "30.000,00", "27.000,00", ""]);
    expect(celulas(tela, /^Informe/)).toEqual(["", "", "27.000,00", ""]);
  });
});
