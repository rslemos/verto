import { Component } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import { documentoDeTeste } from "../../../../../../testing/documento";
import { INFORME_IN1682 } from "../../../../../../testing/informe";
import { Confirmation } from "../../../../confirmation/confirmation";
import { SemCaixa } from "../../../../confirmation/sem-caixa";
import type { Pdf } from "../../../../pdf/pdf";
import type { ComplementoInformeRendimentosBndesIn1682 } from "./informe-rendimentos-in1682";
import type { DadosExtraidosInformeRendimentosBndesIn1682 } from "./informe-rendimentos-in1682";
import { EstencilInformeRendimentosBndesIn1682Form } from "./informe-rendimentos-in1682-form";

// como o app usa o form: dentro da confirmação, sem caixa
@Component({
  imports: [Confirmation, EstencilInformeRendimentosBndesIn1682Form, SemCaixa],
  template: `
    <app-confirmation [documento]="documento" [badge]="{ texto: 'Informe de rendimentos' }" [acoes]="['Importar']"
      acao="Importar" [nome]="{ singular: 'informe de rendimentos do BNDES', plural: 'informes de rendimentos do BNDES' }">
      <app-estencil-informe-rendimentos-bndes-in1682-form appSemCaixa [extraido]="extraido" [(complemento)]="complemento" [pdf]="pdf"/>
    </app-confirmation>
  `,
})
class Hospedeiro {
  readonly documento = documentoDeTeste("%PDF-1.7", "informe.pdf", "application/pdf");
  extraido: DadosExtraidosInformeRendimentosBndesIn1682 = INFORME_IN1682;
  complemento: ComplementoInformeRendimentosBndesIn1682 = {};
  pdf: Pdf | undefined;
}

function monta(pdf?: Pdf) {
  const fixture = TestBed.createComponent(Hospedeiro);
  fixture.componentInstance.pdf = pdf;
  fixture.detectChanges();
  return page.elementLocator(fixture.nativeElement);
}

describe("EstencilInformeRendimentosBndesIn1682Form", () => {
  it("mostra o quadro 4 com a numeração do leiaute", async () => {
    const tela = monta();

    await expect.element(tela.getByRole("row", { name: "4.2 Diárias e ajudas de custo 0,00" })).toBeVisible();
    await expect.element(tela.getByRole("row", { name: "4.7 Outros: Auxílio inventado 1.200,00" })).toBeVisible();
    await expect.element(tela.getByRole("row", { name: /^4\.8/ })).not.toBeInTheDocument();
  });
});
