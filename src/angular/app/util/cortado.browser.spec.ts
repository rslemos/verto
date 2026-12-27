import { Component } from "@angular/core";
import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import { Cortado } from "./cortado";

@Component({
  imports: [Cortado],
  template: `
    <div appCortado #medida="cortado" style="overflow: hidden" [style.height.px]="altura()">
      <div style="height: 100px"></div>
    </div>
    <p>{{ medida.cortado() ? "cortado" : "inteiro" }}</p>
  `,
})
class Hospedeiro {
  readonly altura = signal(100);
}

function monta(altura: number) {
  const fixture = TestBed.createComponent(Hospedeiro);
  fixture.componentInstance.altura.set(altura);
  fixture.detectChanges();
  return { hospedeiro: fixture.componentInstance, tela: page.elementLocator(fixture.nativeElement) };
}

describe("Cortado", () => {
  it("diz se o conteúdo passa da altura do elemento", async () => {
    const { tela } = monta(60);

    await expect.element(tela.getByText("cortado")).toBeVisible();
  });

  it("acompanha a mudança de tamanho do elemento", async () => {
    const { hospedeiro, tela } = monta(60);
    await expect.element(tela.getByText("cortado")).toBeVisible();

    hospedeiro.altura.set(100);

    await expect.element(tela.getByText("inteiro")).toBeVisible();
  });
});
