import { Component } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import { Confirmation } from "./confirmation";

// como o app usa a confirmação: com o formulário do estêncil projetado dentro
@Component({
  imports: [Confirmation],
  template: `
    <app-confirmation [file]="file" badge="Pagamento BNDES">
      <p>formulário do estêncil</p>
    </app-confirmation>
  `,
})
class Hospedeiro {
  file = new File(["%PDF-1.7"], "contracheque.pdf", { type: "application/pdf" });
}

function monta() {
  const fixture = TestBed.createComponent(Hospedeiro);
  fixture.detectChanges();
  return { tela: page.elementLocator(fixture.nativeElement) };
}

describe("Confirmation", () => {
  it("mostra o formulário do estêncil", async () => {
    const { tela } = monta();

    await expect.element(tela.getByText("formulário do estêncil")).toBeVisible();
  });
});
