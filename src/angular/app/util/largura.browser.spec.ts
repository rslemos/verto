import { Component } from "@angular/core";
import { signal } from "@angular/core";
import { viewChild } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import { Largura } from "./largura";

@Component({
  imports: [Largura],
  template: `
    <div appLargura [style.width.px]="largura()">conteúdo</div>
    <p>largura medida: {{ medida().largura() }}</p>
  `,
})
class Hospedeiro {
  readonly largura = signal(300);
  protected readonly medida = viewChild.required(Largura);
}

function monta() {
  const fixture = TestBed.createComponent(Hospedeiro);
  fixture.detectChanges();
  return { hospedeiro: fixture.componentInstance, tela: page.elementLocator(fixture.nativeElement) };
}

describe("Largura", () => {
  it("mede a largura do elemento", async () => {
    const { tela } = monta();

    await expect.element(tela.getByText("largura medida: 300")).toBeVisible();
  });

  it("acompanha a mudança de largura do elemento", async () => {
    const { hospedeiro, tela } = monta();
    await expect.element(tela.getByText("largura medida: 300")).toBeVisible();

    hospedeiro.largura.set(500);

    await expect.element(tela.getByText("largura medida: 500")).toBeVisible();
  });
});
