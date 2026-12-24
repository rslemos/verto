import { Component } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import { documentoDeTeste } from "../../../../../../testing/documento";
import { INFORME } from "../../../../../../testing/informe";
import { Confirmation } from "../../../../confirmation/confirmation";
import { SemCaixa } from "../../../../confirmation/sem-caixa";
import type { ComplementoInformeRendimentosBndesIn2060 } from "./informe-rendimentos-in2060";
import type { DadosExtraidosInformeRendimentosBndesIn2060 } from "./informe-rendimentos-in2060";
import { EstencilInformeRendimentosBndesIn2060Form } from "./informe-rendimentos-in2060-form";

// como o app usa o form: dentro da confirmação, sem caixa
@Component({
  imports: [Confirmation, EstencilInformeRendimentosBndesIn2060Form, SemCaixa],
  template: `
    <app-confirmation [documento]="documento" [badge]="{ texto: 'Informe de rendimentos' }" [acoes]="['Importar']"
      acao="Importar" [nome]="{ singular: 'informe de rendimentos do BNDES', plural: 'informes de rendimentos do BNDES' }">
      <app-estencil-informe-rendimentos-bndes-in2060-form appSemCaixa [extraido]="extraido" [(complemento)]="complemento"/>
    </app-confirmation>
  `,
})
class Hospedeiro {
  readonly documento = documentoDeTeste("%PDF-1.7", "informe.pdf", "application/pdf");
  extraido: DadosExtraidosInformeRendimentosBndesIn2060 = INFORME;
  complemento: ComplementoInformeRendimentosBndesIn2060 = {};
}

describe("EstencilInformeRendimentosBndesIn2060Form", () => {
  it("mostra o extraído", async () => {
    const fixture = TestBed.createComponent(Hospedeiro);
    fixture.detectChanges();
    const tela = page.elementLocator(fixture.nativeElement);

    await expect.element(tela.getByText(/Ano-Calendário de 2026/)).toBeVisible();
  });
});
