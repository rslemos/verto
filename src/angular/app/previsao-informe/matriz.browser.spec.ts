import { Component } from "@angular/core";
import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import { userEvent } from "vitest/browser";
import { Matriz } from "./matriz";
import type { AnoDaMatriz } from "./matriz";
import type { EventoDoTreino } from "./treinador";
import type { CampoDoInforme } from "../informe-rendimentos-irpf/campo";

// inventado
const ANOS: AnoDaMatriz[] = [
  {
    ano: 2026, papel: "previsao",
    somas: {
      ano: 2026,
      verbas: new Map([
        ["Q001", 13000000n], ["Q130", 1200000n], ["Q900", -2000000n], ["Q901", -1000000n], ["MO03", 50000n], ["MZ03", -40000n],
        ["7A01", 3000n], ["7B01", -3000n],
      ]),
      campos: new Map([["tributaveis.impostoRetido", 3100000n]]),
    },
  },
  {
    ano: 2025, papel: "exemplo",
    somas: {
      ano: 2025,
      verbas: new Map([
        ["Q001", 12000000n], ["Q130", 1000000n], ["Q900", -2000000n], ["Q901", -700000n], ["MO03", 50000n], ["MZ03", -50000n],
        ["0Z90", 1000n], ["2Z90", -1000n], ["7A01", 3000n], ["7B01", -1000n],
      ]),
      campos: new Map([
        ["tributaveis.totalDosRendimentos", 13000000n], ["tributaveis.impostoRetido", 2700000n], ["isentos.molestiaGrave", 0n],
        ["exclusivos.decimoTerceiro", 1000000n],
      ]),
    },
  },
  { ano: 2024, papel: "ignorado" },
];

const APRENDIZADOS = new Map<CampoDoInforme, EventoDoTreino>([
  ["tributaveis.totalDosRendimentos", { tipo: "aprendido", somas: [{ negative: false, terms: ["Q001", "Q130"] }] }],
  ["tributaveis.impostoRetido", { tipo: "aprendido", somas: [{ negative: true, terms: ["Q900", "Q901"] }] }],
  ["exclusivos.decimoTerceiro", {
    tipo: "aprendido", somas: [{ negative: false, terms: ["Q130"] }, { negative: false, terms: ["Q001"] }],
  }],
  ["isentos.molestiaGrave", { tipo: "sem-formula" }],
]);

const NEUTROS = [["0Z90", "2Z90"], ["MO03", "MZ03"], ["7A01", "7B01"]];

@Component({
  imports: [Matriz],
  template: `<app-matriz-previsao [anos]="anos()" [aprendizados]="aprendizados()" [neutros]="neutros()"/>`,
})
class Hospedeiro {
  readonly anos = signal<readonly AnoDaMatriz[]>(ANOS);
  readonly aprendizados = signal<ReadonlyMap<CampoDoInforme, EventoDoTreino>>(APRENDIZADOS);
  readonly neutros = signal<readonly (readonly string[])[]>(NEUTROS);
}

function monta(largura?: string, aprendizados = APRENDIZADOS) {
  const fixture = TestBed.createComponent(Hospedeiro);
  fixture.componentInstance.aprendizados.set(aprendizados);
  if (largura !== undefined) Object.assign(fixture.nativeElement.style, { display: "block", width: largura });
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

  it("rola na horizontal quando os anos não cabem", async () => {
    const tela = monta("400px");
    const ultimo = tela.getByRole("columnheader", { name: "2024" });
    await expect.element(ultimo).not.toBeInViewport();

    await userEvent.wheel(tela.getByRole("table"), { delta: { x: 2000 } });

    await expect.element(ultimo).toBeInViewport();
  });

  it("mostra cada campo com a soma aprendida e o valor dela em cada ano", async () => {
    const tela = monta();

    await expect.element(tela.getByRole("row", {
      name: "Rendimentos tributáveis (inclusive férias) Q001 + Q130 142.000,00 previsto 130.000,00 bate",
    })).toBeVisible();
  });

  it("escreve a soma negativa sem o sinal", async () => {
    const tela = monta();

    await expect.element(tela.getByText("Q900 + Q901", { exact: true })).toBeVisible();
  });

  it("mostra o informe real do ano previsto ao lado da previsão", async () => {
    const tela = monta();

    const celula = tela.getByTitle("informe: 31.000,00");
    await expect.element(celula.getByText("30.000,00")).toBeVisible();
    await expect.element(celula.getByText("previsto")).toBeVisible();
  });

  it("deixa escolher a soma do campo que tem mais de uma, a melhor primeiro", async () => {
    const tela = monta();
    const combo = tela.getByRole("combobox", { name: "Soma de 13º salário" });
    await expect.element(combo).toHaveTextContent("1 de 2");

    await combo.click();
    await page.getByRole("option", { name: "2: Q001" }).click();

    await expect.element(combo).toHaveTextContent("2 de 2");
    await expect.element(tela.getByRole("row", { name: /^13º salário 130\.000,00 previsto 120\.000,00 não bate/ })).toBeVisible();
  });

  it("mantém a soma escolhida quando outro campo fica pronto", async () => {
    const fixture = TestBed.createComponent(Hospedeiro);
    fixture.componentInstance.aprendizados.set(new Map([...APRENDIZADOS, ["tributaveis.impostoRetido", { tipo: "aprendendo", sinal: "positivo", progresso: 0.25 }]]));
    fixture.detectChanges();
    const tela = page.elementLocator(fixture.nativeElement);
    const combo = tela.getByRole("combobox", { name: "Soma de 13º salário" });
    await combo.click();
    await page.getByRole("option", { name: "2: Q001" }).click();

    fixture.componentInstance.aprendizados.set(APRENDIZADOS);

    await expect.element(tela.getByText("Q900 + Q901", { exact: true })).toBeVisible();
    await expect.element(combo).toHaveTextContent("2 de 2");
  });

  it("mostra cada grupo neutro com a soma em cada ano: zero, nenhuma verba ou o valor", async () => {
    const tela = monta();

    const grupos = tela.getByRole("rowgroup").filter({ hasText: "Grupos neutros" });
    await expect.element(grupos.getByRole("row", { name: "MO03 + MZ03 100,00 soma zero" })).toBeVisible();
    await expect.element(grupos.getByRole("row", { name: "0Z90 + 2Z90 soma zero" })).toBeVisible();
  });

  it("mostra o grupo que não zera em todo exemplo só quando o usuário pede", async () => {
    const tela = monta();
    const parcial = tela.getByRole("row", { name: "7A01 + 7B01 soma zero 20,00" });
    await expect.element(tela.getByRole("row", { name: /^MO03 \+ MZ03/ })).toBeVisible();
    await expect.element(parcial).not.toBeInTheDocument();

    await tela.getByRole("radio", { name: "Todos (3)" }).click();
    await expect.element(parcial).toBeVisible();

    await tela.getByRole("radio", { name: "Em todos os exemplos (2)" }).click();
    await expect.element(parcial).not.toBeInTheDocument();
  });

  it("explica o que é um grupo neutro", async () => {
    const tela = monta();

    await expect.element(tela.getByRole("button", { name: "O que é um grupo neutro" }))
      .toHaveAccessibleDescription(/^Grupo neutro: duas verbas que somam zero no ano/);
  });

  it("mostra o campo ainda em aprendizado sem fórmula nem valor nos anos", async () => {
    const tela = monta(undefined, new Map([["exclusivos.decimoTerceiro", { tipo: "aprendendo", sinal: "positivo", progresso: 0.25 }]]));

    const barra = tela.getByRole("progressbar", { name: "Aprendendo 13º salário" });
    await expect.element(barra).toBeVisible();
    await expect.element(barra).toHaveAttribute("aria-valuenow", "25");
    await expect.element(tela.getByText("sem fórmula")).not.toBeInTheDocument();
    await expect.element(tela.getByText("—")).not.toBeInTheDocument();
  });

  it("mostra noutra barra a busca da soma negativa", async () => {
    const tela = monta(undefined, new Map([["exclusivos.decimoTerceiro", { tipo: "aprendendo", sinal: "negativo", progresso: 0.5 }]]));

    const barra = tela.getByRole("progressbar", { name: "Aprendendo 13º salário, soma negativa" });
    await expect.element(barra).toHaveAttribute("aria-valuenow", "50");
  });

  it("mostra o campo sem soma", async () => {
    const tela = monta();

    await expect.element(tela.getByRole("row", { name: "Moléstia grave ou acidente em serviço sem fórmula — —" })).toBeVisible();
  });
});
