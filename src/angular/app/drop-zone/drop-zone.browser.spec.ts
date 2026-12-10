import { Component } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Locator } from "vitest/browser";
import { page } from "vitest/browser";
import { userEvent } from "vitest/browser";
import { DropZone } from "./drop-zone";

@Component({
  imports: [DropZone],
  template: `
    <app-drop-zone [(alternate)]="alternado" alternateLabel="Arraste um arquivo para ofuscar"
      (fileSelected)="recebidos.push($event)"/>
  `,
})
class Hospedeiro {
  alternado = false;
  readonly recebidos: File[] = [];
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

// o arrasto vem de outro programa (o gerenciador de arquivos), fora do alcance do navegador: é a fronteira simulada
function arrasta(zona: Locator, tipo: "dragenter" | "dragleave" | "drop", arquivo?: File): void {
  const dataTransfer = new DataTransfer();
  if (arquivo) dataTransfer.items.add(arquivo);
  zona.element().dispatchEvent(new DragEvent(tipo, { bubbles: true, cancelable: true, dataTransfer }));
}

describe("DropZone", () => {
  it("convida a arrastar um arquivo ou clicar", async () => {
    const { zona } = monta();

    await expect.element(zona.getByText("Arraste um arquivo aqui")).toBeVisible();
    await expect.element(zona.getByText("ou clique para selecionar")).toBeVisible();
  });

  it("entrega o arquivo solto sobre ela", async () => {
    const { hospedeiro, zona } = monta();

    arrasta(zona, "dragenter", ARQUIVO);
    arrasta(zona, "drop", ARQUIVO);

    expect(hospedeiro.recebidos.map(f => f.name)).toEqual(["extrato.pdf"]);
  });

  it("avisa que está pronta para receber enquanto o arquivo passa por cima, e desavisa quando ele sai", async () => {
    const { zona } = monta();

    arrasta(zona, "dragenter");
    await expect.element(zona.getByText("Despeje o arquivo aqui")).toBeVisible();

    arrasta(zona, "dragleave");
    await expect.element(zona.getByText("Arraste um arquivo aqui")).toBeVisible();
  });

  it("entrega o arquivo escolhido no seletor", async () => {
    const { hospedeiro, seletor } = monta();

    await userEvent.upload(seletor, ARQUIVO);

    expect(hospedeiro.recebidos.map(f => f.name)).toEqual(["extrato.pdf"]);
  });

  it("alterna para o modo alternativo com Alt+clique, e volta", async () => {
    const { hospedeiro, zona } = monta();

    await zona.click({ modifiers: ["Alt"] });
    await expect.element(zona.getByText("Arraste um arquivo para ofuscar")).toBeVisible();
    expect(hospedeiro.alternado).toBe(true);

    await zona.click({ modifiers: ["Alt"] });
    await expect.element(zona.getByText("Arraste um arquivo aqui")).toBeVisible();
    expect(hospedeiro.alternado).toBe(false);
  });
});
