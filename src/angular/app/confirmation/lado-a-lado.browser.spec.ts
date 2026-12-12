import { Component } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import { pdfDeTeste } from "../../../testing/pdf";
import type { Pdf } from "../pdf/pdf";
import { LadoALado } from "./lado-a-lado";

// como os formulários usam o leiaute: em volta do que mostram, com o PDF quando há
@Component({
  imports: [LadoALado],
  template: `
    <app-lado-a-lado [pdf]="pdf" style="height: 800px">
      <p>formulário do estêncil</p>
    </app-lado-a-lado>
  `,
})
class Hospedeiro {
  pdf: Pdf | undefined = undefined;
}

function monta(pdf?: Pdf) {
  const fixture = TestBed.createComponent(Hospedeiro);
  fixture.componentInstance.pdf = pdf;
  fixture.detectChanges();
  return page.elementLocator(fixture.nativeElement);
}

describe("LadoALado", () => {
  it("mostra o PDF ao lado do formulário", async () => {
    const tela = monta(await pdfDeTeste());

    await expect.element(tela.getByText("um PDF qualquer")).toBeInTheDocument();
    await expect.element(tela.getByText("formulário do estêncil")).toBeVisible();
  });

  it("deixa o formulário sozinho quando não há PDF", async () => {
    const tela = monta();

    await expect.element(tela.getByText("formulário do estêncil")).toBeVisible();
    expect(tela.getByRole("toolbar", { name: "PDF" }).query()).toBeNull();
  });
});
