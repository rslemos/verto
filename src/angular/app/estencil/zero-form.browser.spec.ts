import { Component } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import { userEvent } from "vitest/browser";
import type { ComplementoEstencilZero } from "./zero";
import type { DadosExtraidosEstencilZero } from "./zero";
import { EstencilZeroForm } from "./zero-form";

@Component({
  imports: [EstencilZeroForm],
  template: `<app-estencil-zero-form [extraido]="extraido" [(complemento)]="complemento"/>`,
})
class Hospedeiro {
  readonly extraido: DadosExtraidosEstencilZero = { estencilId: "zero", confianca: 0 };
  complemento: ComplementoEstencilZero = { observacao: "conferir o saldo" };
}

function monta() {
  const fixture = TestBed.createComponent(Hospedeiro);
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

    expect(hospedeiro.complemento).toEqual({ observacao: "conferir o saldo de março" });
  });
});
