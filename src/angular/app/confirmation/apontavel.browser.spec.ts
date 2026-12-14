import { Component } from "@angular/core";
import { inject } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import type { Texto } from "../pdf/pdf";
import { Apontamento } from "./apontavel";
import { Apontavel } from "./apontavel";

function texto(texto: string): Texto {
  return { texto, pagina: 1, x: 10, y: 20, largura: 30, altura: 9 };
}

const NOME = texto("Fulano de Tal");
const CARGO = texto("Analista");
const RODAPE = texto("Total");

// como um form usa a diretiva: o form declara o Apontamento, e cada campo aponta o seu trecho
@Component({
  providers: [Apontamento],
  imports: [Apontavel],
  template: `
    <p [appApontavel]="nome">{{ nome.texto }}</p>
    <p [appApontavel]="cargo">{{ cargo.texto }}</p>
    <p [appApontavel]="undefined">—</p>
    <div style="height: 100px; overflow: auto">
      <p style="height: 300px">um campo alto</p>
      <p [appApontavel]="rodape">{{ rodape.texto }}</p>
    </div>
  `,
})
class Hospedeiro {
  readonly nome = NOME;
  readonly cargo = CARGO;
  readonly rodape = RODAPE;
  readonly apontamento = inject(Apontamento);
}

function monta() {
  const fixture = TestBed.createComponent(Hospedeiro);
  fixture.detectChanges();
  return { hospedeiro: fixture.componentInstance, tela: page.elementLocator(fixture.nativeElement) };
}

describe("Apontavel", () => {
  it("aponta o trecho do campo sob o mouse, e deixa de apontar quando o mouse sai", async () => {
    const { hospedeiro, tela } = monta();

    await tela.getByText("Fulano de Tal").hover();
    expect(hospedeiro.apontamento.texto()).toBe(NOME);

    await tela.getByText("Fulano de Tal").unhover();
    expect(hospedeiro.apontamento.texto()).toBeUndefined();
  });

  it("destaca só o campo apontado, venha o apontamento de onde vier", async () => {
    const { hospedeiro, tela } = monta();

    hospedeiro.apontamento.texto.set(CARGO);

    await expect.element(tela.getByText("Analista")).toHaveClass("apontado");
    await expect.element(tela.getByText("Fulano de Tal")).not.toHaveClass("apontado");
  });

  it("não destaca o campo sem valor quando nada está apontado", async () => {
    const { tela } = monta();

    await expect.element(tela.getByText("Fulano de Tal")).toBeVisible();
    await expect.element(tela.getByText("—")).not.toHaveClass("apontado");
  });

  it("não aponta nada pelo campo sem valor", async () => {
    const { hospedeiro, tela } = monta();
    hospedeiro.apontamento.texto.set(CARGO);

    await tela.getByText("—").hover();

    expect(hospedeiro.apontamento.texto()).toBeUndefined();
    await expect.element(tela.getByText("—")).not.toHaveClass("apontado");
  });

  it("rola até o campo apontado", async () => {
    const { hospedeiro, tela } = monta();
    await expect.element(tela.getByText("Total")).not.toBeInViewport();

    hospedeiro.apontamento.texto.set(RODAPE);

    await expect.element(tela.getByText("Total")).toBeInViewport();
  });
});
