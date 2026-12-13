import { Component } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import { FERIAS } from "../../../../testing/ferias";
import type { ComplementoFeriasBndes } from "./ferias";
import { EstencilFeriasBndesForm } from "./ferias-form";

@Component({
  imports: [EstencilFeriasBndesForm],
  template: `<app-estencil-ferias-bndes-form [extraido]="extraido" [(complemento)]="complemento"/>`,
})
class Hospedeiro {
  readonly extraido = FERIAS;
  complemento: ComplementoFeriasBndes = {};
}

function monta() {
  const fixture = TestBed.createComponent(Hospedeiro);
  fixture.detectChanges();
  return page.elementLocator(fixture.nativeElement);
}

describe("EstencilFeriasBndesForm", () => {
  it("mostra a data do crédito e o valor líquido", async () => {
    const tela = monta();

    await expect.element(tela.getByText("30.01.2026")).toBeVisible();
    await expect.element(tela.getByText("2.600,00")).toBeVisible();
  });

  it("mostra uma linha por rubrica, com os totais no rodapé", async () => {
    const tela = monta();

    await expect.element(tela.getByRole("row", { name: "Q100 Férias 20,00 3.000,00" })).toBeVisible();
    await expect.element(tela.getByRole("row", { name: "Q900 IRRF (férias) 400,00" })).toBeVisible();
    await expect.element(tela.getByRole("row", { name: "Total 3.000,00 400,00" })).toBeVisible();
  });

  it("mostra férias, recibo de quitação, empregado, empresa e conta", async () => {
    const tela = monta();

    await expect.element(tela.getByRole("heading", { name: "Férias" })).toBeVisible();
    await expect.element(tela.getByRole("heading", { name: "Recibo de quitação" })).toBeVisible();
    await expect.element(tela.getByRole("heading", { name: "Empregado" })).toBeVisible();
    await expect.element(tela.getByRole("heading", { name: "Empresa e conta" })).toBeVisible();
    await expect.element(tela.getByText("02.02.2026 a 21.02.2026")).toBeVisible();
    await expect.element(tela.getByText(/registrado eletronicamente pelo empregado em 05\.01\.2026/)).toBeVisible();
    await expect.element(tela.getByText("Fulano de Tal")).toBeVisible();
    await expect.element(tela.getByText("Empresa Inventada S.A.")).toBeVisible();
  });

  it("troca o comprovante pelo JSON do extraído, e volta", async () => {
    const tela = monta();
    const depuracao = tela.getByTitle("Ver JSON");

    await depuracao.click();
    await expect.element(tela.getByText(/"fisico"/)).toBeVisible();
    await expect.element(tela.getByRole("table")).not.toBeInTheDocument();

    await depuracao.click();
    await expect.element(tela.getByRole("table")).toBeVisible();
  });
});
