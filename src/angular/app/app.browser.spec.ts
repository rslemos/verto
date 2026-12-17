import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import { App } from "./app";
import { BANCO } from "./banco/banco";

function abreNo(banco: string) {
  TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: BANCO, useValue: banco }] });
  const fixture = TestBed.createComponent(App);
  fixture.detectChanges();
  return page.elementLocator(fixture.nativeElement);
}

describe("App", () => {
  it("mostra o banco numa faixa fora da produção", async () => {
    const janela = abreNo("verto_dev");

    await expect.element(janela.getByText("verto_dev")).toBeVisible();
  });

  it("não mostra o banco na produção", async () => {
    const janela = abreNo("verto");

    await expect.element(janela.getByText("verto")).not.toBeInTheDocument();
  });
});
