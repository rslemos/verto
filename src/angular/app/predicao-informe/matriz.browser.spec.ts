import { Component } from "@angular/core";
import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import type { CampoDoInforme } from "../informe-rendimentos-irpf/campo";
import type { AnoDaMatriz } from "./matriz";
import { Matriz } from "./matriz";
import type { CampoPredito } from "./predicao";
import type { Papel } from "./predicao";

// inventado
const CAMPOS: CampoPredito[] = [
  {
    campo: "tributaveis.totalDosRendimentos",
    incompleta: false,
    semFormula: undefined,
    solucoes: [{ formula: { sinal: 1n, codigos: ["Q001", "Q130"] }, calculado: new Map([[2026, 14200000n], [2025, 13000000n]]), foraDaCurva: [], erro: 0n, neutros: [], parcelas: new Map() }],
    anos: [
      { ano: 2026, papel: "predizer", informe: undefined },
      { ano: 2025, papel: "explicar", informe: 13000000n },
    ],
  },
  {
    campo: "tributaveis.impostoRetido",
    incompleta: false,
    semFormula: undefined,
    solucoes: [{ formula: { sinal: -1n, codigos: ["Q900", "Q901"] }, calculado: new Map([[2026, 3000000n], [2025, 2700000n]]), foraDaCurva: [], erro: 0n, neutros: [], parcelas: new Map() }],
    anos: [
      { ano: 2026, papel: "predizer", informe: 3100000n },
      { ano: 2025, papel: "explicar", informe: 2700000n },
    ],
  },
  {
    campo: "isentos.molestiaGrave",
    incompleta: false,
    semFormula: "zerado",
    solucoes: [],
    anos: [
      { ano: 2026, papel: "predizer", informe: undefined },
      { ano: 2025, papel: "explicar", informe: 0n },
    ],
  },
  {
    campo: "exclusivos.decimoTerceiro",
    incompleta: false,
    semFormula: undefined,
    solucoes: [
      { formula: { sinal: 1n, codigos: ["Q130"] }, calculado: new Map([[2026, 1100000n], [2025, 1000000n]]), foraDaCurva: [], erro: 0n, neutros: [], parcelas: new Map() },
      { formula: { sinal: 1n, codigos: ["Q131"] }, calculado: new Map([[2026, 1200000n], [2025, 1050000n]]), foraDaCurva: [2025], erro: 50000n, neutros: [], parcelas: new Map() },
    ],
    anos: [
      { ano: 2026, papel: "predizer", informe: undefined },
      { ano: 2025, papel: "explicar", informe: 1000000n },
    ],
  },
];

@Component({
  imports: [Matriz],
  template: `
    <app-matriz-predicao [anos]="anos" [campos]="campos()" [pendentes]="pendentes()" [tempos]="tempos()" [escolhas]="escolhas()"
      (papel)="trocas.push($event)"/>
  `,
})
class Hospedeiro {
  readonly anos: readonly AnoDaMatriz[] = [
    { ano: 2026, papel: "predizer", opcoes: ["ignorar", "predizer"] },
    { ano: 2025, papel: "explicar", opcoes: ["ignorar", "predizer", "explicar"] },
  ];
  /** As trocas de papel pedidas pelo usuário, em ordem. */
  readonly trocas: { readonly ano: number; readonly papel: Papel }[] = [];
  readonly campos = signal<readonly CampoPredito[]>(CAMPOS);
  readonly pendentes = signal<readonly CampoDoInforme[]>([]);
  readonly tempos = signal<ReadonlyMap<CampoDoInforme, number>>(new Map());
  readonly escolhas = signal<ReadonlyMap<CampoDoInforme, number>>(new Map());
}

function monta() {
  const fixture = TestBed.createComponent(Hospedeiro);
  fixture.detectChanges();
  return page.elementLocator(fixture.nativeElement);
}

describe("Matriz", () => {
  it("mostra uma coluna por ano", async () => {
    const tela = monta();

    await expect.element(tela.getByRole("columnheader", { name: /^2026 / })).toBeVisible();
    await expect.element(tela.getByRole("columnheader", { name: /^2025 / })).toBeVisible();
  });

  it("mostra cada campo com a solução e o valor de cada ano", async () => {
    const tela = monta();

    await expect.element(tela.getByRole("row", {
      name: "Rendimentos tributáveis (inclusive férias) 1 de 1 142.000,00 previsto 130.000,00 bate",
    })).toBeVisible();
  });

  it("diz quando a previsão do ano leva hapax somados pelo usuário", async () => {
    const fixture = TestBed.createComponent(Hospedeiro);
    const [total, ...outros] = CAMPOS;
    const solucao = total?.solucoes[0];
    if (total === undefined || solucao === undefined) throw new Error("falta o campo do teste");
    fixture.componentInstance.campos.set([{ ...total, solucoes: [{ ...solucao, comHapax: [2026] }] }, ...outros]);
    fixture.detectChanges();
    const tela = page.elementLocator(fixture.nativeElement);

    await expect.element(tela.getByRole("row", {
      name: "Rendimentos tributáveis (inclusive férias) 1 de 1 142.000,00 previsto com hapax 130.000,00 bate",
    })).toBeVisible();
  });

  it("mostra o informe real do ano predito ao lado da previsão", async () => {
    const tela = monta();

    const celula = tela.getByTitle("informe: 31.000,00");
    await expect.element(celula.getByText("30.000,00")).toBeVisible();
    await expect.element(celula.getByText("previsto")).toBeVisible();
  });

  it("mostra por que o campo ficou sem fórmula", async () => {
    const tela = monta();

    await expect.element(tela.getByRole("row", { name: "Moléstia grave ou acidente em serviço zerado em todos os anos — —" }))
      .toBeVisible();
  });

  it("mostra a melhor solução no campo sem escolha do usuário", async () => {
    const tela = monta();

    await expect.element(tela.getByRole("row", { name: /^13º salário 1 de 2 11\.000,00 previsto/ })).toBeVisible();
  });

  it("mostra a solução escolhida pelo usuário", async () => {
    const fixture = TestBed.createComponent(Hospedeiro);
    fixture.componentInstance.escolhas.set(new Map([["exclusivos.decimoTerceiro", 1]]));
    fixture.detectChanges();
    const tela = page.elementLocator(fixture.nativeElement);

    await expect.element(tela.getByRole("row", { name: /^13º salário 2 de 2 12\.000,00 previsto/ })).toBeVisible();
  });

  it("avisa quando a busca ficou incompleta", async () => {
    const campos = CAMPOS.map(c => c.campo === "isentos.molestiaGrave" ? { ...c, incompleta: true, semFormula: "nao-achada" as const } : c);
    const fixture = TestBed.createComponent(Hospedeiro);
    fixture.componentInstance.campos.set(campos);
    fixture.detectChanges();
    const tela = page.elementLocator(fixture.nativeElement);

    await expect.element(tela.getByRole("row", { name: /^Moléstia grave ou acidente em serviço nenhuma fórmula achada busca incompleta/ }))
      .toBeVisible();
  });

  it("mostra o ano fora da curva com o valor da fórmula e a diferença para o informe", async () => {
    const campos = CAMPOS.map(c => c.campo === "tributaveis.impostoRetido"
      ? {
        ...c,
        solucoes: c.solucoes.map(solucao => ({
          ...solucao, calculado: new Map([[2026, 3000000n], [2025, 2800000n]]), foraDaCurva: [2025], erro: 100000n,
        })),
      }
      : c);
    const fixture = TestBed.createComponent(Hospedeiro);
    fixture.componentInstance.campos.set(campos);
    fixture.detectChanges();
    const tela = page.elementLocator(fixture.nativeElement);

    const celula = tela.getByTitle("informe: 27.000,00");
    await expect.element(celula.getByText("28.000,00")).toBeVisible();
    await expect.element(celula.getByText("fora da curva")).toBeVisible();
    await expect.element(celula.getByText("1.000,00 a mais")).toBeVisible();
  });

  it("marca o ano em Explicar sem o campo como ausente", async () => {
    const campos = CAMPOS.map(c => c.campo === "exclusivos.decimoTerceiro"
      ? { ...c, anos: [{ ano: 2026, papel: "predizer" as const, informe: undefined }, { ano: 2025, papel: "explicar" as const, informe: undefined }] }
      : c);
    const fixture = TestBed.createComponent(Hospedeiro);
    fixture.componentInstance.campos.set(campos);
    fixture.detectChanges();
    const tela = page.elementLocator(fixture.nativeElement);

    await expect.element(tela.getByRole("row", { name: /^13º salário .* 11\.000,00 previsto — ausente$/ })).toBeVisible();
  });

  it("abre e fecha a conta pelo nome do campo", async () => {
    const tela = monta();
    const nome = tela.getByRole("button", { name: "Imposto retido na fonte" });

    await nome.click();
    await expect.element(nome).toHaveAttribute("aria-expanded", "true");
    await nome.click();
    await expect.element(nome).toHaveAttribute("aria-expanded", "false");
  });

  it("mostra um spinner no campo ainda em aprendizado", async () => {
    const fixture = TestBed.createComponent(Hospedeiro);
    fixture.componentInstance.pendentes.set(["isentos.jurosDeMora"]);
    fixture.detectChanges();
    const tela = page.elementLocator(fixture.nativeElement);

    await expect.element(tela.getByRole("progressbar", { name: "Aprendendo Juros de mora" })).toBeVisible();
    await expect.element(tela.getByRole("row", { name: "Juros de mora aprendendo…" })).toBeVisible();
  });

  it("mostra quanto o aprendizado de cada campo levou", async () => {
    const fixture = TestBed.createComponent(Hospedeiro);
    fixture.componentInstance.tempos.set(new Map([["tributaveis.impostoRetido", 1234]]));
    fixture.detectChanges();
    const tela = page.elementLocator(fixture.nativeElement);

    await expect.element(tela.getByRole("row", { name: /^Imposto retido na fonte 1 de 1 1,2 s/ })).toBeVisible();
  });

  it("avisa quando o usuário troca o papel de um ano no cabeçalho", async () => {
    const fixture = TestBed.createComponent(Hospedeiro);
    fixture.detectChanges();
    const tela = page.elementLocator(fixture.nativeElement);

    await expect.element(tela.getByRole("button", { name: "Papel de 2025" })).toHaveTextContent("Explicar");
    await tela.getByRole("button", { name: "Papel de 2025" }).click();
    await page.getByRole("menuitemradio", { name: "Predizer" }).click();

    expect(fixture.componentInstance.trocas).toEqual([{ ano: 2025, papel: "predizer" }]);
  });

  it("abre os papéis dentro do cabeçalho, mesmo com o papel atual no fim da lista", async () => {
    const tela = monta();
    const cabecalho = tela.getByRole("columnheader", { name: /^2025 / });

    await tela.getByRole("button", { name: "Papel de 2025" }).click();

    const lista = page.getByRole("menu", { name: "Papel de 2025" });
    await expect.element(lista).toBeVisible();
    expect(lista.element().getBoundingClientRect().top).toBeGreaterThanOrEqual(cabecalho.element().getBoundingClientRect().top);
  });
});
