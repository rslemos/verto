import { TestBed } from "@angular/core/testing";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import { AcervoDaPrevisao } from "./acervo-da-previsao";
import type { AnoDoAcervo } from "./acervo-da-previsao";
import { PrevisaoInforme } from "./previsao-informe";

const ANOS: AnoDoAcervo[] = [
  { ano: 2026, pagamentos: 12, informe: false },
  { ano: 2025, pagamentos: 12, informe: true },
  { ano: 2024, pagamentos: 12, informe: true },
];

/** O acervo sem banco: o banco fica do outro lado da fronteira do IPC. */
class AcervoFalso {
  async anos(): Promise<AnoDoAcervo[]> {
    return ANOS;
  }
}

beforeEach(() => {
  TestBed.configureTestingModule({ providers: [{ provide: AcervoDaPrevisao, useValue: new AcervoFalso() }] });
});

function monta() {
  const fixture = TestBed.createComponent(PrevisaoInforme);
  fixture.detectChanges();
  return page.elementLocator(fixture.nativeElement);
}

describe("PrevisaoInforme", () => {
  it("mostra o título do caso de uso", async () => {
    const tela = monta();

    await expect.element(tela.getByRole("heading", { name: "Previsão do informe de rendimentos" })).toBeVisible();
  });

  it("começa pela escolha dos anos do acervo", async () => {
    const tela = monta();

    await expect.element(tela.getByRole("radiogroup", { name: "2026" })).toBeVisible();
    await expect.element(tela.getByRole("radiogroup", { name: "2024" })).toBeVisible();
  });
});
