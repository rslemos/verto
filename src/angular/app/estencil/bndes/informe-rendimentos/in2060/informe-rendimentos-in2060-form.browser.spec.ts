import { Component } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import { documentoDeTeste } from "../../../../../../testing/documento";
import { INFORME_IN2060 } from "../../../../../../testing/informe";
import { pdfDeTeste } from "../../../../../../testing/pdf";
import { Confirmation } from "../../../../confirmation/confirmation";
import { SemCaixa } from "../../../../confirmation/sem-caixa";
import type { Pdf } from "../../../../pdf/pdf";
import type { ComplementoInformeRendimentosBndesIn2060 } from "./informe-rendimentos-in2060";
import type { DadosExtraidosInformeRendimentosBndesIn2060 } from "./informe-rendimentos-in2060";
import { EstencilInformeRendimentosBndesIn2060Form } from "./informe-rendimentos-in2060-form";

// como o app usa o form: dentro da confirmação, sem caixa
@Component({
  imports: [Confirmation, EstencilInformeRendimentosBndesIn2060Form, SemCaixa],
  template: `
    <app-confirmation [documento]="documento" [badge]="{ texto: 'Informe de rendimentos' }" [acoes]="['Importar']"
      acao="Importar" [nome]="{ singular: 'informe de rendimentos do BNDES', plural: 'informes de rendimentos do BNDES' }">
      <app-estencil-informe-rendimentos-bndes-in2060-form appSemCaixa [extraido]="extraido" [(complemento)]="complemento"
        [pdf]="pdf"/>
    </app-confirmation>
  `,
})
class Hospedeiro {
  readonly documento = documentoDeTeste("%PDF-1.7", "informe.pdf", "application/pdf");
  extraido: DadosExtraidosInformeRendimentosBndesIn2060 = INFORME_IN2060;
  complemento: ComplementoInformeRendimentosBndesIn2060 = {};
  pdf: Pdf | undefined;
}

function monta(pdf?: Pdf) {
  const fixture = TestBed.createComponent(Hospedeiro);
  fixture.componentInstance.pdf = pdf;
  fixture.detectChanges();
  return page.elementLocator(fixture.nativeElement);
}

describe("EstencilInformeRendimentosBndesIn2060Form", () => {
  it("mostra o ano-calendário e o exercício", async () => {
    const tela = monta();

    await expect.element(tela.getByText("Ano-Calendário de 2026")).toBeVisible();
    await expect.element(tela.getByText("Exercício de 2027")).toBeVisible();
  });

  it("mostra uma linha por item numerado dos quadros 3 a 5", async () => {
    const tela = monta();

    await expect.element(tela.getByRole("row", { name: "3.3 Previdência complementar e Fapi 14.400,00" })).toBeVisible();
    await expect.element(tela.getByRole("row", { name: "4.9 Outros: Auxílio inventado 1.200,00" })).toBeVisible();
    await expect.element(tela.getByRole("row", { name: "5.1 13º salário 10.000,00" })).toBeVisible();
  });

  it("mostra cada processo do quadro 6", async () => {
    const tela = monta();

    await expect.element(tela.getByRole("heading", { name: /6\.1 Número do processo/ })).toBeVisible();
    await expect.element(tela.getByRole("row", { name: "5 Imposto retido na fonte 500,00" })).toBeVisible();
  });

  it("mostra as informações complementares, a fonte pagadora, o beneficiário e o responsável", async () => {
    const tela = monta();

    await expect.element(tela.getByText("Plano de saúde inventado: R$ 1.000,00")).toBeVisible();
    await expect.element(tela.getByText("Empresa Inventada S.A.")).toBeVisible();
    await expect.element(tela.getByText("Fulano de Tal")).toBeVisible();
    await expect.element(tela.getByText("Beltrano de Tal")).toBeVisible();
  });

  it("troca o informe pelo JSON do extraído, e volta", async () => {
    const tela = monta();
    const depuracao = tela.getByTitle("Ver JSON");

    await depuracao.click();
    await expect.element(tela.getByText(/"fisico"/)).toBeVisible();
    await expect.element(tela.getByRole("table").first()).not.toBeInTheDocument();

    await depuracao.click();
    await expect.element(tela.getByRole("table").first()).toBeVisible();
  });

  it("destaca no PDF o campo sob o mouse", async () => {
    const tela = monta(await pdfDeTeste());
    const documento = tela.getByRole("region", { name: "Documento" });
    await expect.element(documento.getByText("um PDF qualquer")).toBeInTheDocument();

    await tela.getByText("Ano-Calendário de 2026").hover();
    await expect.element(documento.getByRole("mark")).toBeInTheDocument();
  });
});
