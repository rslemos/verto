import { Component } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import { userEvent } from "vitest/browser";
import { DropZone } from "./drop-zone";

@Component({
  imports: [DropZone],
  template: `
    <app-drop-zone (filesSelected)="recebidos.push($event)"/>
  `,
})
class Hospedeiro {
  /** Cada entrega, com os seus arquivos. */
  readonly recebidos: (readonly File[])[] = [];
}

function monta() {
  const fixture = TestBed.createComponent(Hospedeiro);
  fixture.detectChanges();
  const tela = page.elementLocator(fixture.nativeElement);
  const zona = tela.getByRole("button");
  // a janela de escolha de arquivo é do sistema: o arquivo escolhido chega pelo campo escondido que ela preenche
  const campo = tela.element().querySelector("input[type=file]");
  if (!(campo instanceof HTMLInputElement)) throw new Error("a DropZone não tem o campo de arquivo");
  return { hospedeiro: fixture.componentInstance, zona, seletor: page.elementLocator(campo) };
}

const ARQUIVO = new File(["%PDF-1.7"], "extrato.pdf", { type: "application/pdf" });
const OUTRO = new File(["%PDF-1.7"], "fatura.pdf", { type: "application/pdf" });

describe("DropZone", () => {
  it("convida a arrastar arquivos ou clicar", async () => {
    const { zona } = monta();

    await expect.element(zona.getByText("Arraste arquivos aqui")).toBeVisible();
    await expect.element(zona.getByText("ou clique para selecionar")).toBeVisible();
  });

  it("entrega de uma vez os arquivos escolhidos juntos no seletor", async () => {
    const { hospedeiro, seletor } = monta();

    await userEvent.upload(seletor, [ARQUIVO, OUTRO]);

    expect(hospedeiro.recebidos.map(entrega => entrega.map(f => f.name))).toEqual([["extrato.pdf", "fatura.pdf"]]);
  });
});
