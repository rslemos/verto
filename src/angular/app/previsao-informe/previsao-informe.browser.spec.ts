import { TestBed } from "@angular/core/testing";
import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import { userEvent } from "vitest/browser";
import { AcervoDaPrevisao } from "./acervo-da-previsao";
import type { AnoDoAcervo } from "./acervo-da-previsao";
import type { SomasDoAno } from "./acervo-da-previsao";
import { PrevisaoInforme } from "./previsao-informe";

// inventado: o salário Q001 e o desconto do imposto Q900
const SOMAS: SomasDoAno[] = [
  { ano: 2026, verbas: new Map([["Q001", 13000000n], ["Q900", -3000000n]]), campos: new Map() },
  {
    ano: 2025, verbas: new Map([["Q001", 12000000n], ["Q900", -2700000n]]),
    campos: new Map([["tributaveis.totalDosRendimentos", 12000000n], ["tributaveis.impostoRetido", 2700000n]]),
  },
  {
    ano: 2024, verbas: new Map([["Q001", 11000000n], ["Q900", -2500000n]]),
    campos: new Map([["tributaveis.totalDosRendimentos", 11000000n], ["tributaveis.impostoRetido", 2500000n]]),
  },
];

/** O acervo sem banco: o banco fica do outro lado da fronteira do IPC. */
class AcervoFalso {
  /** Os anos da última chamada a `somas`. */
  pedidos: readonly number[] = [];

  async anos(): Promise<AnoDoAcervo[]> {
    return SOMAS.map(s => ({ ano: s.ano, pagamentos: 12, informe: s.campos.size > 0 }));
  }

  async somas(anos: readonly number[]): Promise<SomasDoAno[]> {
    this.pedidos = anos;
    return SOMAS.filter(s => anos.includes(s.ano));
  }
}

let acervo: AcervoFalso;

beforeEach(() => {
  acervo = new AcervoFalso();
  TestBed.configureTestingModule({ providers: [{ provide: AcervoDaPrevisao, useValue: acervo }] });
});

afterEach(async () => {
  await page.viewport(1920, 1080);
});

function monta() {
  const fixture = TestBed.createComponent(PrevisaoInforme);
  fixture.detectChanges();
  return page.elementLocator(fixture.nativeElement);
}

describe("PrevisaoInforme", () => {
  it("começa pela escolha dos anos do acervo", async () => {
    const tela = monta();

    await expect.element(tela.getByRole("radiogroup", { name: "2026" })).toBeVisible();
    await expect.element(tela.getByRole("radiogroup", { name: "2024" })).toBeVisible();
  });

  it("aprende com os exemplos e prevê os anos em Previsão", async () => {
    const tela = monta();

    await tela.getByRole("button", { name: "Aprender e prever" }).click();

    await expect.element(tela.getByRole("row", { name: /^Imposto retido na fonte Q900 30\.000,00 previsto/ }))
      .toBeVisible();
  });

  it("mostra o ano ignorado na matriz, sem somá-lo", async () => {
    const tela = monta();

    await tela.getByRole("radiogroup", { name: "2024" }).getByRole("radio", { name: "Ignorado" }).click();
    await tela.getByRole("button", { name: "Aprender e prever" }).click();

    await expect.element(tela.getByRole("columnheader", { name: "2024" })).toBeVisible();
    expect(acervo.pedidos).toEqual([2026, 2025]);
  });

  it("rola a tela na horizontal quando os anos não cabem", async () => {
    await page.viewport(400, 1080);
    const tela = monta();
    await tela.getByRole("button", { name: "Aprender e prever" }).click();
    const ultimo = tela.getByRole("columnheader", { name: "2024" });
    await expect.element(ultimo).not.toBeInViewport();

    await userEvent.wheel(tela.getByRole("heading", { level: 1 }), { delta: { x: 2000 } });

    await expect.element(ultimo).toBeInViewport({ ratio: 1 });
  });

  it("volta à escolha dos anos com os papéis escolhidos", async () => {
    const tela = monta();
    const ignorado2024 = () => tela.getByRole("radiogroup", { name: "2024" }).getByRole("radio", { name: "Ignorado" });
    await ignorado2024().click();
    await tela.getByRole("button", { name: "Aprender e prever" }).click();

    await tela.getByRole("button", { name: "Voltar à escolha dos anos" }).click();

    await expect.element(ignorado2024()).toBeChecked();
  });
});
