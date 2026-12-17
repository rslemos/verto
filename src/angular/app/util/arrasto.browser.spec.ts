import { Component } from "@angular/core";
import { viewChild } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import { Arrasto } from "./arrasto";

@Component({
  imports: [Arrasto],
  template: `
    <div appArrasto (soltou)="recebidos.push($event)">
      <p>{{ arrasto().arrastando() ? "arrastando" : "parado" }}</p>
      <p id="outro">outro elemento</p>
    </div>
  `,
})
class Hospedeiro {
  /** Cada entrega, com os seus arquivos. */
  readonly recebidos: (readonly File[])[] = [];
  protected readonly arrasto = viewChild.required(Arrasto);
}

function monta() {
  const fixture = TestBed.createComponent(Hospedeiro);
  fixture.detectChanges();
  return { hospedeiro: fixture.componentInstance, tela: page.elementLocator(fixture.nativeElement) };
}

const ARQUIVO = new File(["%PDF-1.7"], "extrato.pdf", { type: "application/pdf" });
const OUTRO = new File(["%PDF-1.7"], "fatura.pdf", { type: "application/pdf" });

type Tipo = "dragenter" | "dragleave" | "dragover" | "drop";

// o arrasto vem de outro programa (o gerenciador de arquivos), fora do alcance do navegador: é a fronteira simulada
function arrasta(alvo: Element, tipo: Tipo, ...arquivos: File[]): DragEvent {
  const dataTransfer = new DataTransfer();
  for (const arquivo of arquivos) dataTransfer.items.add(arquivo);
  const evento = new DragEvent(tipo, { bubbles: true, cancelable: true, dataTransfer });
  alvo.dispatchEvent(evento);
  return evento;
}

/** O arrasto de um texto selecionado em outro programa. */
function arrastaTexto(alvo: Element, tipo: Tipo): void {
  const dataTransfer = new DataTransfer();
  dataTransfer.setData("text/plain", "um texto");
  alvo.dispatchEvent(new DragEvent(tipo, { bubbles: true, cancelable: true, dataTransfer }));
}

describe("Arrasto", () => {
  it("avisa enquanto há arquivos sobre a janela, e desavisa quando eles saem", async () => {
    const { tela } = monta();

    arrasta(document.body, "dragenter", ARQUIVO);
    await expect.element(tela.getByText("arrastando")).toBeVisible();

    arrasta(document.body, "dragleave", ARQUIVO);
    await expect.element(tela.getByText("parado")).toBeVisible();
  });

  it("continua avisando quando os arquivos passam de um elemento a outro da janela", async () => {
    const { tela } = monta();
    arrasta(document.body, "dragenter", ARQUIVO);

    arrasta(tela.getByText("outro elemento").element(), "dragenter", ARQUIVO);
    arrasta(document.body, "dragleave", ARQUIVO);

    await expect.element(tela.getByText("arrastando")).toBeVisible();
  });

  it("entrega de uma vez os arquivos soltos juntos, na ordem em que chegaram, e desavisa", async () => {
    const { hospedeiro, tela } = monta();
    arrasta(document.body, "dragenter", ARQUIVO, OUTRO);

    const soltar = arrasta(tela.getByText("outro elemento").element(), "drop", ARQUIVO, OUTRO);

    expect(hospedeiro.recebidos.map(entrega => entrega.map(f => f.name))).toEqual([["extrato.pdf", "fatura.pdf"]]);
    expect(soltar.defaultPrevented).toBe(true);
    await expect.element(tela.getByText("parado")).toBeVisible();
  });

  it("aceita o soltar de arquivos em qualquer lugar da janela", () => {
    monta();

    expect(arrasta(document.body, "dragover", ARQUIVO).defaultPrevented).toBe(true);
  });

  it("não se interessa pelo arrasto de um texto", async () => {
    const { hospedeiro, tela } = monta();

    arrastaTexto(document.body, "dragenter");
    await expect.element(tela.getByText("parado")).toBeVisible();
    arrastaTexto(document.body, "drop");

    expect(hospedeiro.recebidos).toEqual([]);
  });
});
