import { Component } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import { userEvent } from "vitest/browser";
import type { ComplementoOfuscadora } from "./estencil-ofuscadora";
import type { DadosExtraidosOfuscadora } from "./estencil-ofuscadora";
import { OfuscacaoForm } from "./ofuscacao-form";

@Component({
  imports: [OfuscacaoForm],
  template: `<app-ofuscacao-form [extraido]="extraido" [(complemento)]="complemento"/>`,
})
class Hospedeiro {
  extraido: DadosExtraidosOfuscadora = { estencilId: "ofuscadora", confianca: 1, rotulos: ["Competência"] };
  complemento: ComplementoOfuscadora = { preservadas: "Nome Cargo" };
}

function monta() {
  const fixture = TestBed.createComponent(Hospedeiro);
  fixture.detectChanges();
  return { hospedeiro: fixture.componentInstance, tela: page.elementLocator(fixture.nativeElement) };
}

describe("OfuscacaoForm", () => {
  it("mostra as palavras preservadas que já havia", async () => {
    const { tela } = monta();

    await expect.element(tela.getByRole("textbox", { name: "Palavras preservadas" })).toHaveValue("Nome Cargo");
  });

  it("explica como escrever as palavras preservadas", async () => {
    const { tela } = monta();

    await expect.element(tela.getByText(/Separadas por espaço/)).toBeVisible();
  });

  it("mostra os rótulos preservados pelo estêncil", async () => {
    const { tela } = monta();

    await expect.element(tela.getByText("Rótulos preservados pelo estêncil: Competência")).toBeVisible();
  });

  it("entrega o que se escreve nas palavras preservadas", async () => {
    const { hospedeiro, tela } = monta();
    const preservadas = tela.getByRole("textbox", { name: "Palavras preservadas" });

    await preservadas.click();
    await userEvent.keyboard(" Lotação");

    expect(hospedeiro.complemento).toEqual({ preservadas: "Nome Cargo Lotação" });
  });
});
