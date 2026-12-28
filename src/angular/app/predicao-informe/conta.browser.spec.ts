import { Component } from "@angular/core";
import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import { userEvent } from "vitest/browser";
import type { Comprovante } from "./acervo";
import type { Comprovantes } from "./acervo";
import { Conta } from "./conta";
import type { CampoPredito } from "./predicao";
import type { Solucao } from "./predicao";
import type { Somado } from "./somados";
import type { SomasDoAno } from "./somas";

// inventado: o imposto retido de Q900 + Q901, aprendido num treino com um par neutro a mais
const Q900_Q901: Solucao = {
  formula: { sinal: -1n, codigos: ["Q900", "Q901"] },
  calculado: new Map([[2026, 3000000n], [2025, 2700000n]]),
  parcelas: new Map([["Q900", new Map([[2026, 2900000n], [2025, 2600000n]])], ["Q901", new Map([[2026, 100000n], [2025, 100000n]])]]),
  foraDaCurva: [],
  erro: 0n,
  neutros: [["Q910", "Q100"], ["Q200", "Q920"]],
};
const IMPOSTO: CampoPredito = {
  campo: "tributaveis.impostoRetido",
  incompleta: false,
  semFormula: undefined,
  solucoes: [Q900_Q901],
  anos: [
    { ano: 2026, papel: "predizer", informe: undefined },
    { ano: 2025, papel: "explicar", informe: 2700000n },
  ],
};

/** Os comprovantes do acervo: cada grupo de pagamentos, com o ano, o tipo, quantos são e as verbas de cada um. */
function comprovantes(grupos: readonly [number, string | undefined, number, readonly string[]][]): Comprovantes {
  const pagamentos = new Map<number, Comprovante>();
  const porCodigo = new Map<string, Set<number>>();
  for (const [ano, tipo, quantos, codigos] of grupos) {
    for (let i = 0; i < quantos; i++) {
      const id = pagamentos.size + 1;
      pagamentos.set(id, { ano, data: `${ano}-01-30`, tipo });
      for (const codigo of codigos) porCodigo.set(codigo, (porCodigo.get(codigo) ?? new Set()).add(id));
    }
  }
  return { pagamentos, porCodigo };
}

@Component({
  imports: [Conta],
  template: `
    <app-conta-do-campo [campo]="campo()" [(escolhida)]="escolhida" [neutros]="neutros()"
      [comprovantes]="comprovantes()" [somas]="somas()" [descricoes]="descricoes" [(somados)]="somados"/>
  `,
})
class Hospedeiro {
  readonly campo = signal(IMPOSTO);
  readonly escolhida = signal(0);
  readonly somados = signal<readonly Somado[]>([]);
  readonly somas = signal<readonly SomasDoAno[]>([]);
  readonly descricoes = new Map([["Q600", "AUXILIO"]]);
  readonly neutros = signal<readonly (readonly string[])[]>([["Q100", "Q910"]]);
  readonly comprovantes = signal(comprovantes([
    [2026, "mensal", 12, ["Q900", "Q001"]], [2026, "adiantamento", 11, ["Q001"]],
    [2025, "mensal", 12, ["Q900", "Q901"]], [2025, "ferias", 3, ["Q900"]], [2025, undefined, 1, ["Q901"]],
    [2025, "plr", 1, ["Q001"]],
  ]));
}

function monta() {
  const fixture = TestBed.createComponent(Hospedeiro);
  fixture.detectChanges();
  return page.elementLocator(fixture.nativeElement);
}

describe("Conta", () => {
  it("mostra a fórmula e cada verba dela ano a ano", async () => {
    const tela = monta();

    await expect.element(tela.getByText("Q900 + Q901", { exact: true })).toBeVisible();
    await expect.element(tela.getByRole("row", { name: /^Q901 1\.000,00 1\.000,00 / })).toBeVisible();
  });

  it("mostra os pares neutros que só o treino da fórmula escolhida tem", async () => {
    const tela = monta();

    await expect.element(tela.getByText("Pares neutros só no treino desta fórmula: Q200 + Q920.", { exact: true })).toBeVisible();
  });

  it("mostra sob o valor de cada ano em quantos pagamentos a verba aparece, por tipo", async () => {
    const tela = monta();

    // Q901: 12 mensais e 1 sem tipo em 2025; nada em 2026
    const q901 = tela.getByRole("row", { name: /^Q901/ });
    await expect.element(q901.getByText("12× mensal · 1× sem tipo", { exact: true })).toBeVisible();
  });

  it("mostra no cabeçalho de cada ano os pagamentos de cada tipo com alguma verba da fórmula", async () => {
    const tela = monta();

    // os adiantamentos de 2026 e a PLR de 2025 só têm Q001, fora da fórmula
    await expect.element(tela.getByRole("columnheader", { name: "2026 12× mensal" })).toBeVisible();
    await expect.element(tela.getByRole("columnheader", { name: "2025 12× mensal · 3× férias · 1× sem tipo" })).toBeVisible();
  });

  it("mostra cada solução num cartão, com a posição e quanto ela erra", async () => {
    const tela = monta();

    await expect.element(tela.getByRole("radio", { name: "Q900 + Q901 1 de 1 explica todos os anos em Explicar" }))
      .toHaveAttribute("aria-checked", "true");
  });

  it("troca a solução da conta pelo cartão", async () => {
    const fixture = TestBed.createComponent(Hospedeiro);
    const outra: Solucao = {
      ...Q900_Q901,
      formula: { sinal: -1n, codigos: ["Q900"] },
      parcelas: new Map([["Q900", new Map([[2026, 2900000n], [2025, 2600000n]])]]),
      foraDaCurva: [2025],
      erro: 100000n,
    };
    fixture.componentInstance.campo.set({ ...IMPOSTO, solucoes: [Q900_Q901, outra] });
    fixture.detectChanges();
    const tela = page.elementLocator(fixture.nativeElement);

    await tela.getByRole("radio", { name: /^Q900 2 de 2 1 ano fora · erro 1\.000,00/ }).click();

    expect(fixture.componentInstance.escolhida()).toBe(1);
    await expect.element(tela.getByRole("row", { name: /^Q901/ })).not.toBeInTheDocument();
  });

  it("quebra a fórmula comprida sempre depois do +, em até 4 linhas", async () => {
    const codigos = Array.from({ length: 60 }, (_, i) => `R${String(i).padStart(3, "0")}`);
    const fixture = TestBed.createComponent(Hospedeiro);
    fixture.componentInstance.campo.set({ ...IMPOSTO, solucoes: [{ ...Q900_Q901, formula: { sinal: 1n, codigos } }] });
    fixture.detectChanges();
    const tela = page.elementLocator(fixture.nativeElement);
    const formula = tela.getByText(/R000\s\+ R001/);
    await expect.element(formula).toBeVisible();

    const altura = Number.parseFloat(getComputedStyle(formula.element()).lineHeight);
    expect(formula.element().getBoundingClientRect().height).toBeLessThanOrEqual(4 * altura + 1);
  });

  it("deixa em branco o ano em que a verba não aparece, e mostra o zero de verdade", async () => {
    const fixture = TestBed.createComponent(Hospedeiro);
    const solucao: Solucao = {
      ...Q900_Q901,
      parcelas: new Map([["Q900", new Map([[2026, 3000000n], [2025, 2700000n]])], ["Q901", new Map([[2025, 0n]])]]),
    };
    fixture.componentInstance.campo.set({ ...IMPOSTO, solucoes: [solucao] });
    fixture.detectChanges();
    const tela = page.elementLocator(fixture.nativeElement);

    const q901 = tela.getByRole("row", { name: /^Q901/ });
    await expect.element(q901).toBeVisible();
    // a primeira célula é a da descrição
    expect(q901.getByRole("cell").elements().slice(1).map(c => c.textContent.trim())).toEqual(["", "0,00 12× mensal · 1× sem tipo"]);
  });

  it("mostra os hapax que só a fórmula escolhida tem", async () => {
    const fixture = TestBed.createComponent(Hospedeiro);
    // 2024 fica fora da curva: Q600 só aparece lá, e vira hapax de 2026 nesta fórmula; Q777 é hapax de qualquer fórmula
    fixture.componentInstance.campo.set({
      ...IMPOSTO,
      solucoes: [{ ...Q900_Q901, foraDaCurva: [2024] }],
      anos: [...IMPOSTO.anos, { ano: 2024, papel: "explicar", informe: 2500000n }],
    });
    fixture.componentInstance.comprovantes.set(comprovantes([[2026, "decimo-terceiro", 1, ["Q600"]]]));
    fixture.componentInstance.somas.set([
      { ano: 2026, verbas: new Map([["Q900", -2900000n], ["Q600", 12345n], ["Q777", 500n]]), campos: undefined },
      { ano: 2025, verbas: new Map([["Q900", -2600000n]]), campos: undefined },
      { ano: 2024, verbas: new Map([["Q900", -2400000n], ["Q600", 10000n]]), campos: undefined },
    ]);
    fixture.detectChanges();
    const tela = page.elementLocator(fixture.nativeElement);

    await expect.element(tela.getByText("Hapax de 2026 só nesta fórmula, ausentes dos anos que ela explica: Q600 AUXILIO: 123,45 (em 1× 13º (30/01))."))
      .toBeVisible();
  });

  it("lista no fim da conta os hapax do ano a predizer, com o valor no sinal da fórmula", async () => {
    const fixture = TestBed.createComponent(Hospedeiro);
    fixture.componentInstance.comprovantes.set(comprovantes([[2026, "mensal", 1, ["Q900", "Q950"]]]));
    fixture.componentInstance.somas.set([
      { ano: 2026, verbas: new Map([["Q900", -2900000n], ["Q950", -100000n]]), campos: undefined },
      { ano: 2025, verbas: new Map([["Q900", -2600000n], ["Q901", -100000n]]), campos: undefined },
    ]);
    fixture.detectChanges();
    const tela = page.elementLocator(fixture.nativeElement);

    await expect.element(tela.getByRole("row", { name: /^Q950 .*1\.000,00 1× mensal$/ })).toBeVisible();
    await expect.element(tela.getByRole("checkbox", { name: "Incluir Q950 na predição de 2026" })).not.toBeChecked();
  });

  it("entrega o hapax que o usuário inclui na predição, e o tira de volta", async () => {
    const fixture = TestBed.createComponent(Hospedeiro);
    fixture.componentInstance.somas.set([
      { ano: 2026, verbas: new Map([["Q900", -2900000n], ["Q950", -100000n]]), campos: undefined },
      { ano: 2025, verbas: new Map([["Q900", -2600000n], ["Q901", -100000n]]), campos: undefined },
    ]);
    fixture.detectChanges();
    const tela = page.elementLocator(fixture.nativeElement);
    const caixa = tela.getByRole("checkbox", { name: "Incluir Q950 na predição de 2026" });

    await caixa.click();
    expect(fixture.componentInstance.somados()).toEqual([{ ano: 2026, codigo: "Q950" }]);
    await expect.element(caixa).toBeChecked();

    await caixa.click();
    expect(fixture.componentInstance.somados()).toEqual([]);
  });

  it("não rola os cartões para o lado quando cabem todos", async () => {
    const fixture = TestBed.createComponent(Hospedeiro);
    const outra = { ...Q900_Q901, formula: { sinal: -1n as const, codigos: ["Q900"] } };
    fixture.componentInstance.campo.set({ ...IMPOSTO, solucoes: [Q900_Q901, outra] });
    fixture.detectChanges();
    const tela = page.elementLocator(fixture.nativeElement);
    const fileira = tela.getByRole("radiogroup");
    await expect.element(fileira.getByRole("radio").nth(1)).toBeVisible();

    const elemento = fileira.element();
    expect(elemento.scrollWidth).toBe(elemento.clientWidth);
  });

  it("não põe o anel do foco no cartão escolhido, que já tem a borda", async () => {
    const tela = monta();
    const cartao = tela.getByRole("radio");
    await cartao.click();

    // uma tecla qualquer passa o navegador para o modo de teclado, e o foco fica visível
    await userEvent.keyboard("{Shift}");

    expect(getComputedStyle(cartao.element()).outlineStyle).toBe("none");
  });

  it("deixa o usuário selecionar a fórmula do cartão para copiar", async () => {
    const tela = monta();
    const formula = tela.getByText("Q900 + Q901", { exact: true });

    await userEvent.tripleClick(formula);

    expect(window.getSelection()?.toString()).toMatch(/Q900\s\+ Q901/);
  });

  it("troca a solução pelo teclado", async () => {
    const fixture = TestBed.createComponent(Hospedeiro);
    fixture.componentInstance.campo.set({ ...IMPOSTO, solucoes: [Q900_Q901, { ...Q900_Q901, formula: { sinal: -1n, codigos: ["Q900"] } }] });
    fixture.detectChanges();
    const tela = page.elementLocator(fixture.nativeElement);

    (tela.getByRole("radio", { name: /^Q900 2 de 2/ }).element() as HTMLElement).focus();
    await userEvent.keyboard(" ");

    await expect.poll(() => fixture.componentInstance.escolhida()).toBe(1);
  });
});
