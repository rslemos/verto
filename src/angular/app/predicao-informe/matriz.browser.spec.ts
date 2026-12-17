import { Component } from "@angular/core";
import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import { Matriz } from "./matriz";
import type { AnoDaMatriz } from "./matriz";
import type { CampoPredito } from "./predicao";

// inventado
const ANOS: AnoDaMatriz[] = [
  { ano: 2026, papel: "predizer" },
  { ano: 2025, papel: "explicar" },
  { ano: 2024, papel: "ignorar" },
];

const CAMPOS: CampoPredito[] = [
  {
    campo: "tributaveis.totalDosRendimentos", formula: { sinal: 1n, codigos: ["Q001", "Q130"] },
    anos: [
      { ano: 2026, papel: "predizer", informe: undefined, calculado: 14200000n },
      { ano: 2025, papel: "explicar", informe: 13000000n, calculado: 13000000n },
    ],
  },
  {
    campo: "tributaveis.impostoRetido", formula: { sinal: -1n, codigos: ["Q900", "Q901"] },
    anos: [
      { ano: 2026, papel: "predizer", informe: 3100000n, calculado: 3000000n },
      { ano: 2025, papel: "explicar", informe: 2700000n, calculado: 2700000n },
    ],
  },
  {
    campo: "isentos.molestiaGrave", formula: undefined,
    anos: [
      { ano: 2026, papel: "predizer", informe: undefined, calculado: undefined },
      { ano: 2025, papel: "explicar", informe: 0n, calculado: undefined },
    ],
  },
];

@Component({
  imports: [Matriz],
  template: `<app-matriz-predicao [anos]="anos()" [campos]="campos()"/>`,
})
class Hospedeiro {
  readonly anos = signal<readonly AnoDaMatriz[]>(ANOS);
  readonly campos = signal<readonly CampoPredito[]>(CAMPOS);
}

function monta() {
  const fixture = TestBed.createComponent(Hospedeiro);
  fixture.detectChanges();
  return page.elementLocator(fixture.nativeElement);
}

describe("Matriz", () => {
  it("mostra uma coluna por ano, inclusive o ignorado", async () => {
    const tela = monta();

    await expect.element(tela.getByRole("columnheader", { name: "2026" })).toBeVisible();
    await expect.element(tela.getByRole("columnheader", { name: "2025" })).toBeVisible();
    await expect.element(tela.getByRole("columnheader", { name: "2024" })).toBeVisible();
  });

  it("mostra cada campo com a fórmula e o valor de cada ano", async () => {
    const tela = monta();

    await expect.element(tela.getByRole("row", {
      name: "Rendimentos tributáveis (inclusive férias) Q001 + Q130 142.000,00 previsto 130.000,00 bate",
    })).toBeVisible();
  });

  it("escreve a fórmula de descontos como o oposto da soma", async () => {
    const tela = monta();

    await expect.element(tela.getByText("− (Q900 + Q901)")).toBeVisible();
  });

  it("mostra o informe real do ano predito ao lado da previsão", async () => {
    const tela = monta();

    const celula = tela.getByTitle("informe: 31.000,00");
    await expect.element(celula.getByText("30.000,00")).toBeVisible();
    await expect.element(celula.getByText("previsto")).toBeVisible();
  });

  it("mostra o campo sem fórmula", async () => {
    const tela = monta();

    await expect.element(tela.getByRole("row", { name: "Moléstia grave ou acidente em serviço sem fórmula — —" })).toBeVisible();
  });
});
