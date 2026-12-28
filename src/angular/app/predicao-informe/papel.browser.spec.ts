import { Component } from "@angular/core";
import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import { SeletorDePapel } from "./papel";
import type { Papel } from "./predicao";

@Component({
  imports: [SeletorDePapel],
  template: `<app-seletor-de-papel [ano]="2025" [opcoes]="opcoes()" [(papel)]="papel"/>`,
})
class Hospedeiro {
  readonly opcoes = signal<readonly Papel[]>(["ignorar", "predizer", "explicar"]);
  readonly papel = signal<Papel>("predizer");
}

function monta() {
  const fixture = TestBed.createComponent(Hospedeiro);
  fixture.detectChanges();
  return { tela: page.elementLocator(fixture.nativeElement), hospedeiro: fixture.componentInstance };
}

describe("SeletorDePapel", () => {
  it("mostra só o papel atual", async () => {
    const { tela } = monta();

    await expect.element(tela.getByRole("button", { name: "Papel de 2025" })).toHaveTextContent("Predizer");
    await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
  });

  it("abre os papéis na ordem da entrada, com o atual marcado", async () => {
    const { tela } = monta();

    await tela.getByRole("button", { name: "Papel de 2025" }).click();

    const papeis = page.getByRole("menuitemradio").elements().map(e => e.textContent.trim());
    expect(papeis).toEqual(["Ignorar", "Predizer", "Explicar"]);
    await expect.element(page.getByRole("menuitemradio", { name: "Predizer" })).toHaveAttribute("aria-checked", "true");
  });

  it("abre com o papel atual em cima do botão", async () => {
    const { tela } = monta();
    const botao = tela.getByRole("button", { name: "Papel de 2025" });

    await botao.click();

    const atual = page.getByRole("menuitemradio", { name: "Predizer" });
    await expect.element(atual).toBeVisible();
    expect(Math.round(atual.element().getBoundingClientRect().top)).toBe(Math.round(botao.element().getBoundingClientRect().top));
  });

  it("troca o papel pelo clique e fecha a lista", async () => {
    const { tela, hospedeiro } = monta();

    await tela.getByRole("button", { name: "Papel de 2025" }).click();
    await page.getByRole("menuitemradio", { name: "Explicar" }).click();

    expect(hospedeiro.papel()).toBe("explicar");
    await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
    await expect.element(tela.getByRole("button", { name: "Papel de 2025" })).toHaveTextContent("Explicar");
  });
});
