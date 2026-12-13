import { Component } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import { userEvent } from "vitest/browser";
import { pdfDeTeste } from "../../../testing/pdf";
import { Confirmation } from "../confirmation/confirmation";
import type { Pdf } from "../pdf/pdf";
import { EstencilZeroForm } from "./zero-form";

// como o app usa o formulário: dentro da confirmação, que dá o leiaute
@Component({
  imports: [Confirmation, EstencilZeroForm],
  template: `
    <app-confirmation [file]="file" [badge]="{ texto: 'Não reconhecido' }">
      <app-estencil-zero-form [(observacao)]="observacao" [pdf]="pdf"/>
    </app-confirmation>
  `,
})
class Hospedeiro {
  file = new File(["%PDF-1.7"], "nota.pdf", { type: "application/pdf" });
  observacao = "conferir o saldo";
  pdf: Pdf | undefined = undefined;
}

function monta(pdf?: Pdf) {
  const fixture = TestBed.createComponent(Hospedeiro);
  fixture.componentInstance.pdf = pdf;
  fixture.detectChanges();
  return { hospedeiro: fixture.componentInstance, tela: page.elementLocator(fixture.nativeElement) };
}

describe("EstencilZeroForm", () => {
  it("mostra a observação que já havia", async () => {
    const { tela } = monta();

    await expect.element(tela.getByRole("textbox", { name: "Observação" })).toHaveValue("conferir o saldo");
  });

  it("entrega o que se escreve na observação", async () => {
    const { hospedeiro, tela } = monta();
    const observacao = tela.getByRole("textbox", { name: "Observação" });

    await observacao.click();
    await userEvent.keyboard(" de março");

    expect(hospedeiro.observacao).toBe("conferir o saldo de março");
  });

  it("mostra o PDF ao lado da observação quando o arquivo é PDF", async () => {
    const { tela } = monta(await pdfDeTeste());

    await expect.element(tela.getByText("um PDF qualquer")).toBeInTheDocument();
    await expect.element(tela.getByRole("textbox", { name: "Observação" })).toBeVisible();
  });
});
