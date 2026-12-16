import { Component } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import { userEvent } from "vitest/browser";
import type { ComplementoOfuscadora } from "./ofuscadora";
import type { DadosExtraidosOfuscadora } from "./ofuscadora";
import { EstencilOfuscadoraForm } from "./ofuscadora-form";

@Component({
  imports: [EstencilOfuscadoraForm],
  template: `<app-estencil-ofuscadora-form [extraido]="extraido" [(complemento)]="complemento"/>`,
})
class Hospedeiro {
  readonly extraido: DadosExtraidosOfuscadora = { estencilId: "ofuscadora", confianca: 0 };
  complemento: ComplementoOfuscadora = { preservadas: "Nome Cargo" };
}

function monta(preservadas = "Nome Cargo") {
  const fixture = TestBed.createComponent(Hospedeiro);
  fixture.componentInstance.complemento = { preservadas };
  fixture.detectChanges();
  return { hospedeiro: fixture.componentInstance, tela: page.elementLocator(fixture.nativeElement) };
}

describe("EstencilOfuscadoraForm", () => {
  it("mostra as palavras preservadas que já havia", async () => {
    const { tela } = monta();

    await expect.element(tela.getByRole("textbox", { name: "Palavras preservadas" })).toHaveValue("Nome Cargo");
  });

  it("explica como escrever as palavras preservadas", async () => {
    const { tela } = monta();

    await expect.element(tela.getByText(/Separadas por espaço/)).toBeVisible();
  });

  it("entrega o que se escreve nas palavras preservadas", async () => {
    const { hospedeiro, tela } = monta();
    const preservadas = tela.getByRole("textbox", { name: "Palavras preservadas" });

    await preservadas.click();
    await userEvent.keyboard(" Lotação");

    expect(hospedeiro.complemento).toEqual({ preservadas: "Nome Cargo Lotação" });
  });

  it("mostra os itens escritos errado", async () => {
    const { tela } = monta("Nome /(abc/");

    await expect.element(tela.getByRole("alert")).toHaveTextContent("/(abc/: regex inválido");
  });
});
