import { Component } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import type { Summation } from "../subset-sum/summation";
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
  template: `<app-conta-do-campo campo="tributaveis.impostoRetido" [soma]="soma" [anos]="anos" [descricoes]="descricoes"/>`,
})
class Hospedeiro {
  readonly soma: Summation<string> = { negative: true, terms: ["Q900", "Q901"] };
  readonly anos = ANOS;
  readonly descricoes = new Map([["Q900", "IMPOSTO DE RENDA"]]);
}

function monta() {
  const fixture = TestBed.createComponent(Hospedeiro);
  fixture.detectChanges();
  return page.elementLocator(fixture.nativeElement).getByRole("region", { name: "Conta de Imposto retido na fonte" });
}

const celulas = (tela: ReturnType<typeof monta>, linha: RegExp) =>
  tela.getByRole("row", { name: linha }).getByRole("cell").elements().map(celula => celula.textContent);

describe("Conta", () => {
  it("mostra a fórmula inteira", async () => {
    const tela = monta();

    await expect.element(tela.getByText("Q900 + Q901", { exact: true })).toBeVisible();
  });

  it("mostra uma coluna por ano, inclusive o ignorado", async () => {
    const tela = monta();

    await expect.element(tela.getByRole("row", { name: "Verba 2026 2025 2024" })).toBeVisible();
  });

  it("mostra a descrição e o valor de cada verba, com o sinal da soma, e nada no ano sem a verba", async () => {
    const tela = monta();

    await expect.element(tela).toBeVisible();
    expect(celulas(tela, /^Q900/)).toEqual(["IMPOSTO DE RENDA", "20.000,00", "27.000,00", ""]);
    expect(celulas(tela, /^Q901/)).toEqual(["", "10.000,00", "", ""]);
  });

  it("soma as verbas de cada ano, ao lado do informe", async () => {
    const tela = monta();

    await expect.element(tela).toBeVisible();
    expect(celulas(tela, /^Soma/)).toEqual(["", "30.000,00", "27.000,00", ""]);
    expect(celulas(tela, /^Informe/)).toEqual(["", "", "27.000,00", ""]);
  });
});
