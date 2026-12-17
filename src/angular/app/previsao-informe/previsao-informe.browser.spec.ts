import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import { PrevisaoInforme } from "./previsao-informe";

function monta() {
  const fixture = TestBed.createComponent(PrevisaoInforme);
  fixture.detectChanges();
  return page.elementLocator(fixture.nativeElement);
}

describe("PrevisaoInforme", () => {
  it("mostra o título do caso de uso", async () => {
    const tela = monta();

    await expect.element(tela.getByRole("heading", { name: "Previsão do informe de rendimentos" })).toBeVisible();
  });
});
