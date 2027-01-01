import { Component } from "@angular/core";
import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import type { PagamentosPorTipo } from "./acervo-da-previsao";
import { Matriz } from "./matriz";
import type { AnoDaMatriz } from "./matriz";
import type { Escolhas } from "./matriz";
import type { EventoDoTreino } from "./treinador";
import type { CampoDoInforme } from "../informe-rendimentos-irpf/campo";

// inventado
const ANOS: AnoDaMatriz[] = [
  {
    ano: 2026, papel: "previsao",
    somas: {
      ano: 2026,
      verbas: new Map([["Q001", 13000000n], ["Q130", 1200000n], ["Q900", -2000000n], ["Q901", -1000000n]]),
      campos: new Map([["tributaveis.impostoRetido", 3100000n]]),
    },
  },
  {
    ano: 2025, papel: "exemplo",
    somas: {
      ano: 2025,
      verbas: new Map([["Q001", 12000000n], ["Q130", 1000000n], ["Q900", -2000000n], ["Q901", -700000n]]),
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

@Component({
  imports: [Matriz],
  template: `
    <app-matriz-previsao [anos]="anos()" [aprendizados]="aprendizados()" [pagamentos]="pagamentos"
      [(escolhas)]="escolhas" [aberto]="aberto()" (abre)="aberto.set($event)"/>
  `,
})
class Hospedeiro {
  readonly anos = signal<readonly AnoDaMatriz[]>(ANOS);
  readonly aprendizados = signal<ReadonlyMap<CampoDoInforme, EventoDoTreino>>(APRENDIZADOS);
  readonly pagamentos: PagamentosPorTipo = new Map([
    [2026, new Map([["adiantamento", 11], ["mensal", 12]])],
    [2025, new Map([["sem-tipo", 1], ["decimo-terceiro", 2], ["mensal", 12], ["ferias", 3]])],
  ]);
  readonly escolhas = signal<Escolhas>(new Map());
  readonly aberto = signal<CampoDoInforme | undefined>(undefined);
}

function monta(aprendizados = APRENDIZADOS) {
  const fixture = TestBed.createComponent(Hospedeiro);
  fixture.componentInstance.aprendizados.set(aprendizados);
  fixture.detectChanges();
  return page.elementLocator(fixture.nativeElement);
}

describe("Matriz", () => {
  it("mostra uma coluna por ano, inclusive o ignorado", async () => {
    const tela = monta();

    await expect.element(tela.getByRole("columnheader", { name: /^2026/ })).toBeVisible();
    await expect.element(tela.getByRole("columnheader", { name: /^2025/ })).toBeVisible();
    await expect.element(tela.getByRole("columnheader", { name: /^2024/ })).toBeVisible();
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

  it("mostra o campo ainda em aprendizado sem fórmula nem valor nos anos", async () => {
    const tela = monta(new Map([["exclusivos.decimoTerceiro", { tipo: "aprendendo", sinal: "positivo", progresso: 0.25 }]]));

    const barra = tela.getByRole("progressbar", { name: "Aprendendo 13º salário" });
    await expect.element(barra).toBeVisible();
    await expect.element(barra).toHaveAttribute("aria-valuenow", "25");
    await expect.element(tela.getByText("sem fórmula")).not.toBeInTheDocument();
    await expect.element(tela.getByText("—")).not.toBeInTheDocument();
  });

  it("mostra noutra barra a busca da soma negativa", async () => {
    const tela = monta(new Map([["exclusivos.decimoTerceiro", { tipo: "aprendendo", sinal: "negativo", progresso: 0.5 }]]));

    const barra = tela.getByRole("progressbar", { name: "Aprendendo 13º salário, soma negativa" });
    await expect.element(barra).toHaveAttribute("aria-valuenow", "50");
  });

  it("mostra quantos pagamentos de cada tipo o ano tem", async () => {
    const tela = monta();

    const cabecalho = (nome: string) => tela.getByRole("columnheader", { name: nome, exact: true });
    await expect.element(cabecalho("2026 12× mensal 11× adiantamento")).toBeVisible();
    await expect.element(cabecalho("2025 12× mensal 3× férias 2× 13º 1× sem tipo")).toBeVisible();
  });

  it("abre a conta do campo clicado, só onde há soma", async () => {
    const tela = monta();
    const imposto = tela.getByRole("button", { name: "Imposto retido na fonte" });
    await expect.element(imposto).toHaveAttribute("aria-pressed", "false");

    await imposto.click();

    await expect.element(imposto).toHaveAttribute("aria-pressed", "true");
    await expect.element(tela.getByRole("button", { name: "Moléstia grave ou acidente em serviço" })).not.toBeInTheDocument();
  });

  it("mostra o campo sem soma", async () => {
    const tela = monta();

    await expect.element(tela.getByRole("row", { name: "Moléstia grave ou acidente em serviço sem fórmula — —" })).toBeVisible();
  });
});
