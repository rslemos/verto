import { Component } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import { documentoDeTeste } from "../../../../../testing/documento";
import { FERIAS } from "../../../../../testing/ferias";
import { pdfDeTeste } from "../../../../../testing/pdf";
import { Confirmation } from "../../../confirmation/confirmation";
import { SemCaixa } from "../../../confirmation/sem-caixa";
import type { Pdf } from "../../../pdf/pdf";
import type { ComplementoFeriasBndes } from "./ferias";
import type { DadosExtraidosFeriasBndes } from "./ferias";
import { EstencilFeriasBndesForm } from "./ferias-form";

// como o app usa o form: dentro da confirmação, sem caixa
@Component({
  imports: [Confirmation, EstencilFeriasBndesForm, SemCaixa],
  template: `
    <app-confirmation [documento]="documento" [badge]="{ texto: 'Férias' }" [acoes]="['Importar']" acao="Importar"
      [nome]="{ singular: 'comprovante de férias do BNDES', plural: 'comprovantes de férias do BNDES' }">
      <app-estencil-ferias-bndes-form appSemCaixa [extraido]="extraido" [(complemento)]="complemento" [pdf]="pdf"/>
    </app-confirmation>
  `,
})
class Hospedeiro {
  readonly documento = documentoDeTeste("%PDF-1.7", "ferias.pdf", "application/pdf");
  extraido: DadosExtraidosFeriasBndes = FERIAS;
  complemento: ComplementoFeriasBndes = {};
  pdf: Pdf | undefined;
}

function monta(pdf?: Pdf, extraido = FERIAS) {
  const fixture = TestBed.createComponent(Hospedeiro);
  fixture.componentInstance.pdf = pdf;
  fixture.componentInstance.extraido = extraido;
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

  it("destaca no PDF o campo sob o mouse", async () => {
    const tela = monta(await pdfDeTeste());
    const documento = tela.getByRole("region", { name: "Documento" });
    await expect.element(documento.getByText("um PDF qualquer")).toBeInTheDocument();

    await tela.getByText("30.01.2026").hover();
    await expect.element(documento.getByRole("mark")).toBeInTheDocument();

    await tela.getByText("30.01.2026").unhover();
    await expect.element(documento.getByRole("mark")).not.toBeInTheDocument();
  });

  it("destaca o campo sob o mouse no PDF", async () => {
    const pdf = await pdfDeTeste("Analista");
    const [cargo] = await pdf.textos(1);
    if (!cargo) throw new Error("o PDF de teste não tem texto");
    const { cabecalho } = FERIAS.fisico;
    const tela = monta(pdf, { ...FERIAS, fisico: { ...FERIAS.fisico, cabecalho: { ...cabecalho, cargo } } });
    const campo = tela.getByRole("definition").filter({ hasText: "Analista" });
    await expect.element(campo).not.toHaveClass("apontado");

    await tela.getByRole("region", { name: "Documento" }).getByText("Analista").hover();

    await expect.element(campo).toHaveClass("apontado");
  });
});
