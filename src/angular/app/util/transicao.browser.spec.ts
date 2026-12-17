import { Component } from "@angular/core";
import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import { Transicao } from "./transicao";

@Component({
  template: `<p>{{ texto() }}</p>`,
})
class Hospedeiro {
  readonly texto = signal("antes");
}

function monta() {
  const fixture = TestBed.createComponent(Hospedeiro);
  fixture.detectChanges();
  return { hospedeiro: fixture.componentInstance, tela: page.elementLocator(fixture.nativeElement) };
}

describe("Transicao", () => {
  it("muda a tela", async () => {
    const { hospedeiro, tela } = monta();

    await TestBed.inject(Transicao).muda("teste", () => hospedeiro.texto.set("depois"));

    expect(tela.getByText("depois").query()).not.toBeNull();
  });

  it("faz as duas mudanças quando uma transição interrompe a outra", async () => {
    const { hospedeiro, tela } = monta();
    const transicao = TestBed.inject(Transicao);

    const primeira = transicao.muda("teste", () => hospedeiro.texto.set("meio"));
    const segunda = transicao.muda("teste", () => hospedeiro.texto.set(`${hospedeiro.texto()} e depois`));
    await Promise.allSettled([primeira, segunda]);

    await expect.element(tela.getByText("meio e depois")).toBeVisible();
  });
});
