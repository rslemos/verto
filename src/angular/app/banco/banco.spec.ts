import { Component } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { Title } from "@angular/platform-browser";
import { provideRouter } from "@angular/router";
import { RouterTestingHarness } from "@angular/router/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { BANCO } from "./banco";
import { TituloComBanco } from "./banco";

@Component({ template: "" })
class Tela {}

async function navegaNo(banco: string, url: string): Promise<void> {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: "", title: "Verto", component: Tela },
        { path: "importacao", title: "Importação", component: Tela },
      ]),
      { provide: BANCO, useValue: banco },
      { provide: Title, useClass: TituloComBanco },
    ],
  });
  const harness = await RouterTestingHarness.create();
  await harness.navigateByUrl(url);
}

describe("TituloComBanco", () => {
  it("põe o banco no título da rota fora da produção", async () => {
    await navegaNo("verto_dev", "/importacao");

    expect(document.title).toBe("Importação — verto_dev");
  });

  it("põe o banco no título dado pelo caso de uso", async () => {
    await navegaNo("verto_dev", "/importacao");

    TestBed.inject(Title).setTitle("Importação: 2 de 3");

    expect(document.title).toBe("Importação: 2 de 3 — verto_dev");
  });

  it("deixa o título como está na produção", async () => {
    await navegaNo("verto", "/");

    expect(document.title).toBe("Verto");
  });
});
