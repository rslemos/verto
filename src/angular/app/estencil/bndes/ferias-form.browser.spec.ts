import { Component } from "@angular/core";
import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import { FERIAS } from "../../../../testing/ferias";
import { pdfDeTeste } from "../../../../testing/pdf";
import type { Pdf } from "../../pdf/pdf";
import { EstencilFeriasBndesForm } from "./ferias-form";

@Component({
  imports: [EstencilFeriasBndesForm],
  template: `
    @if (pdf(); as pdf) {
      <app-estencil-ferias-bndes-form [extraido]="extraido" [pdf]="pdf"/>
    }
  `,
})
class Hospedeiro {
  readonly pdf = signal<Pdf | undefined>(undefined);
  readonly extraido = FERIAS;
}

async function monta() {
  const fixture = TestBed.createComponent(Hospedeiro);
  fixture.componentInstance.pdf.set(await pdfDeTeste());
  fixture.detectChanges();
  return page.elementLocator(fixture.nativeElement);
}

describe("EstencilFeriasBndesForm", () => {
  it("mostra a data do crédito e o valor líquido", async () => {
    const tela = await monta();

    await expect.element(tela.getByText("30.01.2026")).toBeVisible();
    await expect.element(tela.getByText("2.600,00")).toBeVisible();
  });

  it("mostra uma linha por rubrica, com os totais no rodapé", async () => {
    const tela = await monta();

    await expect.element(tela.getByRole("row", { name: "Q100 Férias 20,00 3.000,00" })).toBeVisible();
    await expect.element(tela.getByRole("row", { name: "Q900 IRRF (férias) 400,00" })).toBeVisible();
    await expect.element(tela.getByRole("row", { name: "Total 3.000,00 400,00" })).toBeVisible();
  });

  it("mostra férias, recibo de quitação, empregado, empresa e conta", async () => {
    const tela = await monta();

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
    const tela = await monta();
    const depuracao = tela.getByTitle("Ver JSON");

    await depuracao.click();
    await expect.element(tela.getByText(/"fisico"/)).toBeVisible();
    await expect.element(tela.getByRole("table")).not.toBeInTheDocument();

    await depuracao.click();
    await expect.element(tela.getByRole("table")).toBeVisible();
  });
});
