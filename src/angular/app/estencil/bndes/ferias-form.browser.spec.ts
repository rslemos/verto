import { Component } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import { FERIAS } from "../../../../testing/ferias";
import { EstencilFeriasBndesForm } from "./ferias-form";

@Component({
  imports: [EstencilFeriasBndesForm],
  template: `<app-estencil-ferias-bndes-form [extraido]="extraido"/>`,
})
class Hospedeiro {
  readonly extraido = FERIAS;
}

function monta() {
  const fixture = TestBed.createComponent(Hospedeiro);
  fixture.detectChanges();
  return page.elementLocator(fixture.nativeElement);
}

describe("EstencilFeriasBndesForm", () => {
  it("mostra o JSON do extraído", async () => {
    const tela = monta();

    await expect.element(tela.getByText(/"fisico"/)).toBeVisible();
    await expect.element(tela.getByText(/"Fulano de Tal"/)).toBeVisible();
  });
});
