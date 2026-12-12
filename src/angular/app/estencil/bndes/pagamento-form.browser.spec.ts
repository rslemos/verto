import { Component } from "@angular/core";
import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import { CONTRACHEQUE } from "../../../../testing/contracheque";
import { pdfDeTeste } from "../../../../testing/pdf";
import type { Pdf } from "../../pdf/pdf";
import { EstencilPagamentoBndesForm } from "./pagamento-form";
import type { TipoDePagamento } from "./tipo-pagamento";

@Component({
  imports: [EstencilPagamentoBndesForm],
  template: `
    @if (pdf(); as pdf) {
      <app-estencil-pagamento-bndes-form [extraido]="extraido" [pdf]="pdf" [(tipo)]="tipo"/>
    }
  `,
})
class Hospedeiro {
  readonly pdf = signal<Pdf | undefined>(undefined);
  readonly extraido = CONTRACHEQUE;
  tipo: TipoDePagamento | undefined = undefined;
}

async function monta() {
  const fixture = TestBed.createComponent(Hospedeiro);
  fixture.componentInstance.pdf.set(await pdfDeTeste());
  fixture.detectChanges();
  return { hospedeiro: fixture.componentInstance, tela: page.elementLocator(fixture.nativeElement) };
}

describe("EstencilPagamentoBndesForm", () => {
  it("mostra a data do pagamento e a competência", async () => {
    const { tela } = await monta();

    await expect.element(tela.getByText("20.03.2026")).toBeVisible();
    await expect.element(tela.getByText("01.03.2026")).toBeVisible();
  });

  it("mostra uma linha por rubrica, com os totais no rodapé", async () => {
    const { tela } = await monta();

    await expect.element(tela.getByRole("row", { name: "Q001 Salário 1.000,00" })).toBeVisible();
    await expect.element(tela.getByRole("row", { name: "Q900 Imposto de renda 100,00" })).toBeVisible();
    await expect.element(tela.getByRole("row", { name: "Total 1.000,00 100,00" })).toBeVisible();
  });

  it("mostra previsões, bases de cálculo, empregado, empresa e conta", async () => {
    const { tela } = await monta();

    await expect.element(tela.getByRole("heading", { name: "Previsões" })).toBeVisible();
    await expect.element(tela.getByRole("heading", { name: "Bases de cálculo" })).toBeVisible();
    await expect.element(tela.getByRole("heading", { name: "Empregado" })).toBeVisible();
    await expect.element(tela.getByRole("heading", { name: "Empresa e conta" })).toBeVisible();
    await expect.element(tela.getByText("900,00")).toBeVisible();
    await expect.element(tela.getByText("Fulano de Tal")).toBeVisible();
    await expect.element(tela.getByText("Empresa Inventada S.A.")).toBeVisible();
  });

  it("entrega o tipo escolhido, e o esvazia de novo", async () => {
    const { hospedeiro, tela } = await monta();
    // com o campo vazio, o rótulo fica por cima dele, como um placeholder: quem clica no campo, clica no rótulo
    const tipo = tela.getByText("Tipo do pagamento");

    await tipo.click();
    // a lista de opções abre fora do formulário, por cima da página
    await page.getByRole("option", { name: "Mensal" }).click();
    expect(hospedeiro.tipo).toBe("mensal");
    await expect.element(tela.getByRole("combobox", { name: "Tipo do pagamento" })).toHaveTextContent("Mensal");

    await tipo.click();
    await page.getByRole("option", { name: "—" }).click();
    expect(hospedeiro.tipo).toBeUndefined();
  });

  it("troca o contracheque pelo JSON do extraído, e volta", async () => {
    const { tela } = await monta();
    const depuracao = tela.getByTitle("Ver JSON");

    await depuracao.click();
    await expect.element(tela.getByText(/"fisico"/)).toBeVisible();
    await expect.element(tela.getByRole("table")).not.toBeInTheDocument();

    await depuracao.click();
    await expect.element(tela.getByRole("table")).toBeVisible();
  });
});
