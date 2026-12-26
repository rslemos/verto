import { Component } from "@angular/core";
import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import { userEvent } from "vitest/browser";
import type { SomasAprendidas } from "./aprendizado";
import { Matriz } from "./matriz";
import type { AnoDaMatriz } from "./matriz";
import type { CampoDoInforme } from "../informe-rendimentos-irpf/campo";
import { Summation } from "../subset-sum/summation";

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

const SOMAS: SomasAprendidas = new Map<CampoDoInforme, readonly Summation<string>[]>([
  ["tributaveis.totalDosRendimentos", [new Summation(false, ["Q001", "Q130"])]],
  ["tributaveis.impostoRetido", [new Summation(true, ["Q900", "Q901"])]],
  ["exclusivos.decimoTerceiro", [new Summation(false, ["Q130"]), new Summation(false, ["Q001"])]],
  ["isentos.molestiaGrave", []],
]);

const GRANDE = new Summation(false, Array.from({ length: 40 }, (_, i) => `Q${100 + i}`));

const NEUTROS = [["0Z90", "2Z90"], ["MO03", "MZ03"], ["7A01", "7B01"]];

@Component({
  imports: [Matriz],
  template: `<app-matriz-previsao [anos]="anos()" [somas]="somas()" [neutros]="neutros()"/>`,
})
class Hospedeiro {
  readonly anos = signal<readonly AnoDaMatriz[]>(ANOS);
  readonly somas = signal<SomasAprendidas>(SOMAS);
  readonly neutros = signal<readonly (readonly string[])[]>(NEUTROS);
}

function monta(largura?: string, somas = SOMAS) {
  const fixture = TestBed.createComponent(Hospedeiro);
  fixture.componentInstance.somas.set(somas);
  // a largura do hospedeiro, para os anos não caberem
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

  it("corta em 3 linhas a fórmula que não cabe, e a abre inteira quando o usuário pede", async () => {
    const tela = monta("400px", new Map([["tributaveis.totalDosRendimentos", [GRANDE]]]));
    const texto = tela.getByText(/^Q100 \+ Q101 /);
    const altura = () => texto.element().clientHeight;
    const abre = tela.getByRole("button", { name: "ver os 40 termos" });
    await expect.element(abre).toBeVisible();
    const cortada = altura();

    await abre.click();
    expect(altura()).toBeGreaterThan(cortada);

    await tela.getByRole("button", { name: "recolher" }).click();
    expect(altura()).toBe(cortada);
  });

  it("não oferece abrir a fórmula que cabe", async () => {
    const tela = monta();
    await expect.element(tela.getByText("Q001 + Q130", { exact: true })).toBeVisible();

    await expect.element(tela.getByRole("button", { name: /^ver os/ })).not.toBeInTheDocument();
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
    await expect.element(combo).toHaveTextContent("1 de 2: Q130");

    await combo.click();
    await page.getByRole("option", { name: "2 de 2: Q001" }).click();

    await expect.element(combo).toHaveTextContent("2 de 2: Q001");
    await expect.element(tela.getByRole("row", { name: /^13º salário 130\.000,00 previsto 120\.000,00 não bate/ })).toBeVisible();
  });

  it("mantém a soma escolhida quando outro campo fica pronto", async () => {
    const fixture = TestBed.createComponent(Hospedeiro);
    fixture.componentInstance.somas.set(new Map([...SOMAS, ["tributaveis.impostoRetido", undefined]]));
    fixture.detectChanges();
    const tela = page.elementLocator(fixture.nativeElement);
    const combo = tela.getByRole("combobox", { name: "Soma de 13º salário" });
    await combo.click();
    await page.getByRole("option", { name: "2 de 2: Q001" }).click();

    fixture.componentInstance.somas.set(SOMAS);

    await expect.element(tela.getByText("Q900 + Q901", { exact: true })).toBeVisible();
    await expect.element(combo).toHaveTextContent("2 de 2: Q001");
  });

  it("corta em 3 linhas a fórmula no combo e nas opções, e abre só a do combo", async () => {
    const outra = new Summation(false, [...GRANDE.terms, "Q900"]);
    const tela = monta("400px", new Map([["tributaveis.totalDosRendimentos", [GRANDE, outra]]]));
    const combo = tela.getByRole("combobox");
    const altura = () => combo.element().clientHeight;
    const abre = tela.getByRole("button", { name: "ver os 40 termos" });
    await expect.element(abre).toBeVisible();
    const cortada = altura();

    await abre.click();
    expect(altura()).toBeGreaterThan(cortada);

    await combo.click();
    const opcao = page.getByRole("option", { name: /^2 de 2: Q100/ });
    await expect.element(opcao).toBeVisible();
    expect(opcao.element().clientHeight).toBeLessThan(altura());

    await opcao.click();
    await tela.getByRole("button", { name: "recolher" }).click();
    expect(altura()).toBe(cortada);
    await expect.element(tela.getByRole("button", { name: "ver os 41 termos" })).toBeVisible();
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

  it("mostra o campo ainda em aprendizado, sem valor nos anos", async () => {
    const tela = monta(undefined, new Map([["exclusivos.decimoTerceiro", undefined]]));

    await expect.element(tela.getByRole("progressbar", { name: "Aprendendo 13º salário" })).toBeVisible();
    await expect.element(tela.getByText("sem fórmula")).not.toBeInTheDocument();
    await expect.element(tela.getByText("—")).not.toBeInTheDocument();
  });

  it("mostra o campo sem soma", async () => {
    const tela = monta();

    await expect.element(tela.getByRole("row", { name: "Moléstia grave ou acidente em serviço sem fórmula — —" })).toBeVisible();
  });
});
