import { provideLocationMocks } from "@angular/common/testing";
import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { RouterTestingHarness } from "@angular/router/testing";
import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { page } from "vitest/browser";
import { userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { WorkerDoTreino } from "../../../testing/worker-do-treino";
import { WorkerSemFim } from "../../../testing/worker-do-treino";
import { rotas } from "../app.routes";
import { AcervoDaPrevisao } from "./acervo-da-previsao";
import type { AnoDoAcervo } from "./acervo-da-previsao";
import type { LancamentosPorRubrica } from "./acervo-da-previsao";
import type { PagamentoDoAcervo } from "./acervo-da-previsao";
import type { PagamentosPorTipo } from "./acervo-da-previsao";
import type { SomasDoAno } from "./acervo-da-previsao";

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

  /** Verbas a mais em todos os anos, cada uma com o valor de outra. */
  extra: readonly (readonly [nova: string, original: string])[] = [];

  private copias({ verbas }: SomasDoAno): [string, bigint][] {
    return this.extra.map(([nova, original]) => [nova, verbas.get(original) ?? 0n]);
  }

  async anos(): Promise<AnoDoAcervo[]> {
    return SOMAS.map(s => ({ ano: s.ano, pagamentos: 12, informe: s.campos.size > 0 }));
  }

  async pagamentos(): Promise<readonly PagamentoDoAcervo[]> {
    return SOMAS.map(s => ({ ano: s.ano, tipo: "mensal", verbas: new Set(s.verbas.keys()) }));
  }

  async pagamentosPorTipo(): Promise<PagamentosPorTipo> {
    return new Map(SOMAS.map(s => [s.ano, new Map([["mensal", 12]])]));
  }

  async lancamentosPorRubrica(): Promise<LancamentosPorRubrica> {
    return new Map(SOMAS.map(s => [s.ano, new Map([...s.verbas.keys()].map(codigo => [codigo, 12]))]));
  }

  async descricoes(): Promise<ReadonlyMap<string, string>> {
    return new Map([["Q900", "IMPOSTO DE RENDA"]]);
  }

  async somas(anos: readonly number[]): Promise<SomasDoAno[]> {
    this.pedidos = anos;
    return SOMAS.filter(s => anos.includes(s.ano)).map(s => ({ ...s, verbas: new Map([...s.verbas, ...this.copias(s)]) }));
  }
}

let acervo: AcervoFalso;

beforeEach(() => {
  acervo = new AcervoFalso();
  WorkerDoTreino.vivos = 0;
  vi.stubGlobal("Worker", WorkerDoTreino);
  TestBed.configureTestingModule({
    providers: [provideRouter(rotas), provideLocationMocks(), { provide: AcervoDaPrevisao, useValue: acervo }],
  });
});

afterEach(async () => {
  vi.unstubAllGlobals();
  await page.viewport(1920, 1080);
});

async function monta(url = "/informe") {
  const harness = await RouterTestingHarness.create(url);
  return page.elementLocator(harness.fixture.nativeElement);
}

describe("PrevisaoInforme", () => {
  it("começa pela escolha dos anos do acervo", async () => {
    const tela = await monta();

    await expect.element(tela.getByRole("radiogroup", { name: "2026" })).toBeVisible();
    await expect.element(tela.getByRole("radiogroup", { name: "2024" })).toBeVisible();
  });

  it("aprende com os exemplos e prevê os anos em Previsão", async () => {
    const tela = await monta();

    await tela.getByRole("button", { name: "Aprender e prever" }).click();

    await expect.element(tela.getByRole("row", { name: /^Imposto retido na fonte Q900 30\.000,00 previsto/ }))
      .toBeVisible();
  });

  it("mostra o ano ignorado na matriz, sem somá-lo", async () => {
    const tela = await monta();

    await tela.getByRole("radiogroup", { name: "2024" }).getByRole("radio", { name: "Ignorado" }).click();
    await tela.getByRole("button", { name: "Aprender e prever" }).click();

    await expect.element(tela.getByRole("columnheader", { name: /^2024/ })).toBeVisible();
    expect(acervo.pedidos).toEqual([2026, 2025]);
  });

  it("rola a tela na horizontal quando os anos não cabem", async () => {
    await page.viewport(400, 1080);
    const tela = await monta();
    await tela.getByRole("button", { name: "Aprender e prever" }).click();
    const ultimo = tela.getByRole("columnheader", { name: /^2024/ });
    await expect.element(ultimo).not.toBeInViewport();

    await userEvent.wheel(tela.getByRole("heading", { level: 1 }), { delta: { x: 2000 } });

    await expect.element(ultimo).toBeInViewport({ ratio: 1 });
  });

  it("mostra na matriz os pagamentos de cada ano", async () => {
    const tela = await monta();

    await tela.getByRole("button", { name: "Aprender e prever" }).click();

    await expect.element(tela.getByRole("columnheader", { name: "2026 12× mensal" })).toBeVisible();
  });

  it("mostra a conta do campo clicado", async () => {
    const tela = await monta();
    await tela.getByRole("button", { name: "Aprender e prever" }).click();

    await tela.getByRole("button", { name: "Imposto retido na fonte" }).click();

    const conta = tela.getByRole("region", { name: "Conta de Imposto retido na fonte" });
    await expect.element(conta.getByRole("row", { name: "Q900 IMPOSTO DE RENDA 30.000,00 1× mensal 27.000,00 1× mensal 25.000,00 1× mensal" })).toBeVisible();
  });

  it("alinha os anos da conta com os da matriz", async () => {
    const tela = await monta();
    await tela.getByRole("button", { name: "Aprender e prever" }).click();
    await tela.getByRole("button", { name: "Imposto retido na fonte" }).click();

    const colunas = (tabela: Locator) => tabela.getByRole("columnheader", { name: /^20/ }).elements()
      .map(ano => ano.getBoundingClientRect()).map(({ left, width }) => ({ left, width }));
    const tabelas = tela.getByRole("table");
    await expect.element(tabelas).toHaveLength(2);
    expect(colunas(tabelas.nth(0))).toHaveLength(3);
    expect(colunas(tabelas.nth(1))).toEqual(colunas(tabelas.nth(0)));
  });

  it("rola a tela até a conta", async () => {
    await page.viewport(1920, 500);
    const tela = await monta();
    await tela.getByRole("button", { name: "Aprender e prever" }).click();

    await tela.getByRole("button", { name: "Imposto retido na fonte" }).click();

    const conta = tela.getByRole("region", { name: "Conta de Imposto retido na fonte" });
    await expect.element(conta.getByRole("row", { name: /^Informe/ })).toBeInViewport({ ratio: 1 });
  });

  it("a conta acompanha a soma escolhida", async () => {
    // Q001 e Q002 iguais em todos os anos: duas somas dão o total dos rendimentos
    acervo.extra = [["Q002", "Q001"]];
    const tela = await monta();
    await tela.getByRole("button", { name: "Aprender e prever" }).click();
    await tela.getByRole("button", { name: "Rendimentos tributáveis (inclusive férias)" }).click();
    const conta = tela.getByRole("region", { name: "Conta de Rendimentos tributáveis (inclusive férias)" });
    await expect.element(conta.getByRole("row", { name: /^Q001/ })).toBeVisible();

    await tela.getByRole("combobox", { name: "Soma de Rendimentos tributáveis (inclusive férias)" }).click();
    await page.getByRole("option", { name: "2: Q002" }).click();

    await expect.element(conta.getByRole("row", { name: /^Q002/ })).toBeVisible();
    await expect.element(conta.getByRole("row", { name: /^Q001/ })).not.toBeInTheDocument();
  });

  it("rola a matriz junto com a conta na horizontal", async () => {
    await page.viewport(400, 2000);
    const tela = await monta();
    await tela.getByRole("button", { name: "Aprender e prever" }).click();
    await tela.getByRole("button", { name: "Imposto retido na fonte" }).click();
    const ultimo = tela.getByRole("table").nth(0).getByRole("columnheader", { name: /^2024/ });
    await expect.element(ultimo).not.toBeInViewport();

    await userEvent.wheel(tela.getByRole("table").nth(1), { delta: { x: 2000 } });

    await expect.element(ultimo).toBeInViewport({ ratio: 1 });
  });

  it("mantém os títulos e a fórmula à vista na rolagem horizontal", async () => {
    await page.viewport(700, 1400);
    const tela = await monta();
    await tela.getByRole("button", { name: "Aprender e prever" }).click();
    await tela.getByRole("button", { name: "Imposto retido na fonte" }).click();
    const conta = tela.getByRole("region", { name: "Conta de Imposto retido na fonte" });

    await userEvent.wheel(tela.getByRole("table").nth(0), { delta: { x: 2000 } });

    await expect.element(conta.getByRole("columnheader", { name: /^2024/ })).toBeInViewport({ ratio: 1 });
    await expect.element(tela.getByRole("heading", { level: 1 })).toBeInViewport({ ratio: 1 });
    await expect.element(tela.getByRole("link", { name: "Voltar à escolha dos anos" })).toBeInViewport({ ratio: 1 });
    await expect.element(conta.getByRole("heading", { level: 2 })).toBeInViewport({ ratio: 0.9 });
    await expect.element(conta.getByRole("paragraph")).toBeInViewport({ ratio: 0.9 });
  });

  it("mantém o nome do campo e o da verba à vista na rolagem horizontal", async () => {
    await page.viewport(700, 1400);
    const tela = await monta();
    await tela.getByRole("button", { name: "Aprender e prever" }).click();
    await tela.getByRole("button", { name: "Imposto retido na fonte" }).click();
    const conta = tela.getByRole("region", { name: "Conta de Imposto retido na fonte" });

    await userEvent.wheel(tela.getByRole("table").nth(0), { delta: { x: 2000 } });

    await expect.element(conta.getByRole("columnheader", { name: /^2024/ })).toBeInViewport({ ratio: 1 });
    await expect.element(tela.getByRole("button", { name: "Imposto retido na fonte" })).toBeInViewport({ ratio: 1 });
    await expect.element(conta.getByText("IMPOSTO DE RENDA")).toBeInViewport({ ratio: 0.9 });
  });

  it("encerra cada worker quando o campo fica pronto", async () => {
    const tela = await monta();

    await tela.getByRole("button", { name: "Aprender e prever" }).click();

    await expect.element(tela.getByRole("columnheader", { name: /^2026/ })).toBeVisible();
    expect(WorkerDoTreino.vivos).toBe(0);
  });

  it("encerra o treino na volta à escolha dos anos", async () => {
    vi.stubGlobal("Worker", WorkerSemFim);
    const tela = await monta();
    await tela.getByRole("button", { name: "Aprender e prever" }).click();
    await expect.element(tela.getByRole("columnheader", { name: /^2026/ })).toBeVisible();
    expect(WorkerDoTreino.vivos).toBeGreaterThan(0);

    await tela.getByRole("link", { name: "Voltar à escolha dos anos" }).click();

    await expect.poll(() => WorkerDoTreino.vivos).toBe(0);
  });

  it("volta à escolha dos anos com os papéis escolhidos", async () => {
    const tela = await monta();
    const ignorado2024 = () => tela.getByRole("radiogroup", { name: "2024" }).getByRole("radio", { name: "Ignorado" });
    await ignorado2024().click();
    await tela.getByRole("button", { name: "Aprender e prever" }).click();

    await tela.getByRole("link", { name: "Voltar à escolha dos anos" }).click();

    await expect.element(ignorado2024()).toBeChecked();
  });

  it("volta à escolha dos anos quando a matriz abre sem os papéis", async () => {
    const tela = await monta("/informe/matriz");

    await expect.element(tela.getByRole("radiogroup", { name: "2026" })).toBeVisible();
  });
});
