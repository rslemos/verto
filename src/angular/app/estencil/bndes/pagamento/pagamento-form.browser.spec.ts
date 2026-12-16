import { Component } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import { CONTRACHEQUE } from "../../../../../testing/contracheque";
import { documentoDeTeste } from "../../../../../testing/documento";
import { pdfDeTeste } from "../../../../../testing/pdf";
import { Confirmation } from "../../../confirmation/confirmation";
import { SemCaixa } from "../../../confirmation/sem-caixa";
import type { Pdf } from "../../../pdf/pdf";
import type { ComplementoPagamentoBndes } from "./pagamento";
import type { DadosExtraidosPagamentoBndes } from "./pagamento";
import { EstencilPagamentoBndesForm } from "./pagamento-form";

// como o app usa o form: dentro da confirmação, sem caixa
@Component({
  imports: [Confirmation, EstencilPagamentoBndesForm, SemCaixa],
  template: `
    <app-confirmation [documento]="documento" [badge]="{ texto: 'Pagamento' }" [acoes]="['Importar']" acao="Importar"
      [nome]="{ singular: 'pagamento do BNDES', plural: 'pagamentos do BNDES' }">
      <app-estencil-pagamento-bndes-form appSemCaixa [extraido]="extraido" [(complemento)]="complemento" [pdf]="pdf"/>
    </app-confirmation>
  `,
})
class Hospedeiro {
  readonly documento = documentoDeTeste("%PDF-1.7", "contracheque.pdf", "application/pdf");
  extraido: DadosExtraidosPagamentoBndes = CONTRACHEQUE;
  complemento: ComplementoPagamentoBndes = { tipo: undefined };
  pdf: Pdf | undefined;
}

function monta(pdf?: Pdf, extraido = CONTRACHEQUE) {
  const fixture = TestBed.createComponent(Hospedeiro);
  fixture.componentInstance.pdf = pdf;
  fixture.componentInstance.extraido = extraido;
  fixture.detectChanges();
  return { hospedeiro: fixture.componentInstance, tela: page.elementLocator(fixture.nativeElement) };
}

describe("EstencilPagamentoBndesForm", () => {
  it("mostra a data do pagamento e a competência", async () => {
    const { tela } = monta();

    await expect.element(tela.getByText("20.03.2026")).toBeVisible();
    await expect.element(tela.getByText("01.03.2026")).toBeVisible();
  });

  it("mostra uma linha por rubrica, com os totais no rodapé", async () => {
    const { tela } = monta();

    await expect.element(tela.getByRole("row", { name: "Q001 Salário 1.000,00" })).toBeVisible();
    await expect.element(tela.getByRole("row", { name: "Q900 Imposto de renda 100,00" })).toBeVisible();
    await expect.element(tela.getByRole("row", { name: "Total 1.000,00 100,00" })).toBeVisible();
  });

  it("mostra previsões, bases de cálculo, empregado, empresa e conta", async () => {
    const { tela } = monta();

    await expect.element(tela.getByRole("heading", { name: "Previsões" })).toBeVisible();
    await expect.element(tela.getByRole("heading", { name: "Bases de cálculo" })).toBeVisible();
    await expect.element(tela.getByRole("heading", { name: "Empregado" })).toBeVisible();
    await expect.element(tela.getByRole("heading", { name: "Empresa e conta" })).toBeVisible();
    await expect.element(tela.getByText("900,00")).toBeVisible();
    await expect.element(tela.getByText("Fulano de Tal")).toBeVisible();
    await expect.element(tela.getByText("Empresa Inventada S.A.")).toBeVisible();
  });

  it("entrega o tipo escolhido, e o esvazia de novo", async () => {
    const { hospedeiro, tela } = monta();
    // com o campo vazio, o rótulo fica por cima dele, como um placeholder: quem clica no campo, clica no rótulo
    const tipo = tela.getByText("Tipo do pagamento");

    await tipo.click();
    // a lista de opções abre fora do formulário, por cima da página
    await page.getByRole("option", { name: "Mensal" }).click();
    expect(hospedeiro.complemento).toEqual({ tipo: "mensal" });
    await expect.element(tela.getByRole("combobox", { name: "Tipo do pagamento" })).toHaveTextContent("Mensal");

    await tipo.click();
    await page.getByRole("option", { name: "—" }).click();
    expect(hospedeiro.complemento).toEqual({ tipo: undefined });
  });

  it("troca o contracheque pelo JSON do extraído, e volta", async () => {
    const { tela } = monta();
    const depuracao = tela.getByTitle("Ver JSON");

    await depuracao.click();
    await expect.element(tela.getByText(/"fisico"/)).toBeVisible();
    await expect.element(tela.getByRole("table")).not.toBeInTheDocument();

    await depuracao.click();
    await expect.element(tela.getByRole("table")).toBeVisible();
  });

  it("destaca no PDF o campo sob o mouse", async () => {
    const { tela } = monta(await pdfDeTeste());
    const documento = tela.getByRole("region", { name: "Documento" });
    await expect.element(documento.getByText("um PDF qualquer")).toBeInTheDocument();

    await tela.getByText("Fulano de Tal").hover();
    await expect.element(documento.getByRole("mark")).toBeInTheDocument();

    await tela.getByText("Fulano de Tal").unhover();
    await expect.element(documento.getByRole("mark")).not.toBeInTheDocument();
  });

  it("destaca o campo sob o mouse no PDF", async () => {
    const pdf = await pdfDeTeste("Fulano de Tal");
    const [nome] = await pdf.textos(1);
    if (!nome) throw new Error("o PDF de teste não tem texto");
    const { cabecalho } = CONTRACHEQUE.fisico;
    const { tela } = monta(pdf, { ...CONTRACHEQUE, fisico: { ...CONTRACHEQUE.fisico, cabecalho: { ...cabecalho, nome } } });
    const campo = tela.getByRole("definition").filter({ hasText: "Fulano de Tal" });
    await expect.element(campo).not.toHaveClass("apontado");

    await tela.getByRole("region", { name: "Documento" }).getByText("Fulano de Tal").hover();

    await expect.element(campo).toHaveClass("apontado");
  });
});
