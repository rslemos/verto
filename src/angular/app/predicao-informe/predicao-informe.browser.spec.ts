import { TestBed } from "@angular/core/testing";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { PreditorNaMesmaThread } from "../../../testing/preditor";
import { Acervo } from "./acervo";
import type { AnoDoAcervo } from "./acervo";
import type { Comprovante } from "./acervo";
import type { Comprovantes } from "./acervo";
import type { PagamentosPorTipo } from "./acervo";
import type { RubricasDoAno } from "./acervo";
import { PredicaoInforme } from "./predicao-informe";
import { Preditor } from "./preditor";
import type { SomasDoAno } from "./somas";

// inventado: o salário Q001, o desconto do imposto Q900 e o adiantamento Q100, descontado em Q910;
// a previdência complementar sai de Q500 até 2024 e de Q500 + Q501 em 2025
const SOMAS: SomasDoAno[] = [
  { ano: 2026, verbas: new Map([["Q001", 13000000n], ["Q900", -3000000n], ["Q777", 12345n]]), campos: undefined },
  {
    ano: 2025, verbas: new Map([
      ["Q001", 12000000n], ["Q900", -2700000n], ["Q100", 500000n], ["Q910", -500000n], ["Q500", -10000n], ["Q501", -2000n],
    ]),
    campos: new Map([
      ["tributaveis.totalDosRendimentos", 12000000n], ["tributaveis.impostoRetido", 2700000n],
      ["tributaveis.previdenciaComplementar", 12000n],
    ]),
  },
  {
    ano: 2024, verbas: new Map([
      ["Q001", 11000000n], ["Q900", -2500000n], ["Q100", 400000n], ["Q910", -400000n], ["Q500", -9000n], ["Q501", -1000n],
    ]),
    campos: new Map([
      ["tributaveis.totalDosRendimentos", 11000000n], ["tributaveis.impostoRetido", 2500000n],
      ["tributaveis.previdenciaComplementar", 9000n],
    ]),
  },
  {
    ano: 2023, verbas: new Map([
      ["Q001", 10000000n], ["Q900", -2300000n], ["Q100", 300000n], ["Q910", -300000n], ["Q500", -8000n], ["Q501", -700n],
    ]),
    campos: new Map([
      ["tributaveis.totalDosRendimentos", 10000000n], ["tributaveis.impostoRetido", 2300000n],
      ["tributaveis.previdenciaComplementar", 8000n],
    ]),
  },
  {
    ano: 2022, verbas: new Map([
      ["Q001", 9000000n], ["Q900", -2100000n], ["Q100", 200000n], ["Q910", -200000n], ["Q500", -7000n], ["Q501", -500n],
    ]),
    campos: new Map([
      ["tributaveis.totalDosRendimentos", 9000000n], ["tributaveis.impostoRetido", 2100000n],
      ["tributaveis.previdenciaComplementar", 7000n],
    ]),
  },
];

/** O acervo sem banco: o banco fica do outro lado da fronteira do IPC. */
class AcervoFalso {
  /** Os anos pedidos à última soma. */
  pedidos: readonly number[] = [];

  async anos(): Promise<AnoDoAcervo[]> {
    return SOMAS.map(s => ({ ano: s.ano, pagamentos: 12, informe: s.campos !== undefined }));
  }

  async pagamentos(anos: readonly number[]): Promise<PagamentosPorTipo> {
    return new Map(anos.map(ano => [ano, new Map([["mensal", 12], [undefined, 1]])]));
  }

  // cada ano: 12 pagamentos mensais com todas as verbas do ano, e um sem tipo só com Q001
  async comprovantes(anos: readonly number[]): Promise<Comprovantes> {
    const pagamentos = new Map<number, Comprovante>();
    const porCodigo = new Map<string, Set<number>>();
    for (const s of SOMAS.filter(s => anos.includes(s.ano))) {
      for (let mes = 1; mes <= 13; mes++) {
        const id = s.ano * 100 + mes;
        pagamentos.set(id, { ano: s.ano, data: `${s.ano}-${String(Math.min(mes, 12)).padStart(2, "0")}-28`, tipo: mes > 12 ? undefined : "mensal" });
        for (const codigo of mes > 12 ? ["Q001"] : s.verbas.keys()) porCodigo.set(codigo, (porCodigo.get(codigo) ?? new Set()).add(id));
      }
    }
    return { pagamentos, porCodigo };
  }

  async rubricas(): Promise<ReadonlyMap<number, RubricasDoAno>> {
    return new Map(SOMAS.map(s => [s.ano, { lancamentos: 30, codigos: new Set(s.verbas.keys()) }]));
  }

  async descricoes(): Promise<ReadonlyMap<string, string>> {
    return new Map([["Q900", "IRRF"], ["Q777", "AUXILIO"]]);
  }

  async somas(anos: readonly number[]): Promise<SomasDoAno[]> {
    this.pedidos = anos;
    return SOMAS.filter(s => anos.includes(s.ano));
  }
}

let acervo: AcervoFalso;

beforeEach(() => {
  acervo = new AcervoFalso();
  TestBed.configureTestingModule({
    providers: [{ provide: Acervo, useValue: acervo }, { provide: Preditor, useClass: PreditorNaMesmaThread }],
  });
});

function monta() {
  const fixture = TestBed.createComponent(PredicaoInforme);
  fixture.detectChanges();
  return page.elementLocator(fixture.nativeElement);
}

describe("PredicaoInforme", () => {
  it("começa pela escolha dos anos do acervo", async () => {
    const tela = monta();

    await expect.element(tela.getByRole("radiogroup", { name: "2026" })).toBeVisible();
    await expect.element(tela.getByRole("radiogroup", { name: "2024" })).toBeVisible();
  });

  it("aprende com os anos em Explicar e prediz os demais", async () => {
    const tela = monta();

    await tela.getByRole("button", { name: "Aprender e predizer" }).click();

    // entre a fórmula e os valores, quanto o aprendizado do campo levou
    await expect.element(tela.getByRole("row", { name: /^Imposto retido na fonte 1 de 1 .* s 30\.000,00 previsto/ }))
      .toBeVisible();
  });

  it("termina o aprendizado sem campo pendente", async () => {
    const tela = monta();

    await tela.getByRole("button", { name: "Aprender e predizer" }).click();

    await expect.element(tela.getByRole("row", { name: /^Imposto retido na fonte/ })).toBeVisible();
    await expect.element(tela.getByRole("progressbar")).not.toBeInTheDocument();
  });

  it("abre a conta do campo clicado abaixo da matriz", async () => {
    const tela = monta();
    await tela.getByRole("button", { name: "Aprender e predizer" }).click();

    await tela.getByRole("button", { name: "Imposto retido na fonte" }).click();

    const conta = tela.getByRole("region", { name: "Conta de Imposto retido na fonte" });
    await expect.element(conta.getByRole("row", { name: "Q900 IRRF 30.000,00 12× mensal 27.000,00 12× mensal 25.000,00 12× mensal 23.000,00 12× mensal 21.000,00 12× mensal" })).toBeVisible();
    await expect.element(conta.getByRole("row", { name: "Soma predizer 30.000,00 explica 27.000,00 explica 25.000,00 explica 23.000,00 explica 21.000,00" })).toBeVisible();
    await expect.element(conta.getByRole("row", { name: "Informe — 27.000,00 25.000,00 23.000,00 21.000,00" })).toBeVisible();
  });

  it("marca na conta o papel de cada ano e a diferença para o informe", async () => {
    const tela = monta();
    await tela.getByRole("button", { name: "Aprender e predizer" }).click();

    await tela.getByRole("button", { name: "Previdência complementar e Fapi" }).click();

    const conta = tela.getByRole("region", { name: "Conta de Previdência complementar e Fapi" });
    // na soma: 2026 a predizer, 2025 fora da curva, os demais explicados
    await expect.element(conta.getByRole("row", { name: /^Soma predizer \S+ fora da curva \S+ explica \S+ explica / })).toBeVisible();
    await expect.element(conta.getByRole("row", { name: "Diferença 20,00 a menos bate bate bate" })).toBeVisible();
  });

  it("mostra os grupos neutros nas observações", async () => {
    const tela = monta();

    await tela.getByRole("button", { name: "Aprender e predizer" }).click();

    const observacoes = tela.getByRole("region", { name: "Observações" });
    await expect.element(observacoes.getByRole("list", { name: "Grupos neutros" }).getByRole("listitem")).toHaveTextContent("Q100 + Q910");
  });

  it("mostra nas observações os hapax de cada ano a predizer, com a descrição, o valor e os pagamentos", async () => {
    const tela = monta();
    await tela.getByRole("button", { name: "Aprender e predizer" }).click();

    const lista = tela.getByRole("list", { name: "Hapax de 2026" });
    const hapax = lista.getByRole("listitem");
    await expect.element(hapax).toBeVisible();
    // nos 12 pagamentos mensais de 2026, que trazem todas as verbas do ano
    expect(hapax.element().textContent.replace(/\s+/g, " ").trim())
      .toMatch(/^Q777 AUXILIO: 123,45 em 12× mensal \(28\/01, 28\/02, .*28\/12\)$/);
  });

  it("mostra nas observações o ano fora da curva", async () => {
    const tela = monta();

    await tela.getByRole("button", { name: "Aprender e predizer" }).click();

    await expect.element(tela.getByRole("region", { name: "Observações" })
      .getByText("Previdência complementar e Fapi: a fórmula explica 2024, 2023, 2022; não explica 2025.")).toBeVisible();
  });

  it("não soma os anos ignorados", async () => {
    const tela = monta();

    await tela.getByRole("radiogroup", { name: "2024" }).getByRole("radio", { name: "Ignorar" }).click();
    await tela.getByRole("button", { name: "Aprender e predizer" }).click();

    await expect.element(tela.getByRole("columnheader", { name: /^2025 / })).toBeVisible();
    expect(acervo.pedidos).toEqual([2026, 2025, 2023, 2022]);
  });

  it("volta à escolha dos anos com os papéis escolhidos", async () => {
    const tela = monta();
    const ignorar2024 = () => tela.getByRole("radiogroup", { name: "2024" }).getByRole("radio", { name: "Ignorar" });
    await ignorar2024().click();
    await tela.getByRole("button", { name: "Aprender e predizer" }).click();

    await tela.getByRole("button", { name: "Voltar à escolha dos anos" }).click();

    await expect.element(ignorar2024()).toBeChecked();
  });

  it("aprende de novo quando o usuário troca o papel de um ano na matriz", async () => {
    const tela = monta();
    await tela.getByRole("button", { name: "Aprender e predizer" }).click();
    const observacoes = tela.getByRole("region", { name: "Observações" });
    await expect.element(observacoes.getByText(/^Previdência complementar e Fapi: /)).toBeVisible();

    await tela.getByRole("button", { name: "Papel de 2025" }).click();
    await page.getByRole("menuitemradio", { name: "Ignorar" }).click();

    // sem 2025, a previdência complementar é Q500 em todos os anos em Explicar: nenhum ano fora da curva
    await expect.element(tela.getByRole("row", { name: /^Previdência complementar e Fapi 1 de 1 / })).toBeVisible();
    await expect.element(observacoes.getByText(/^Previdência complementar e Fapi: /)).not.toBeInTheDocument();
    expect(acervo.pedidos).toEqual([2026, 2024, 2023, 2022]);
  });

  it("avisa no campo cuja fórmula mudou depois de aprender de novo", async () => {
    const tela = monta();
    await tela.getByRole("button", { name: "Aprender e predizer" }).click();
    await expect.element(tela.getByRole("row", { name: /^Previdência complementar e Fapi 1 de 1 / })).toBeVisible();

    await tela.getByRole("button", { name: "Papel de 2024" }).click();
    await page.getByRole("menuitemradio", { name: "Ignorar" }).click();

    // sem 2024, nenhum treino de três anos explica a previdência complementar
    await expect.element(tela.getByRole("row", { name: /^Previdência complementar e Fapi nenhuma fórmula achada recalculado: a fórmula mudou/ }))
      .toBeVisible();
    await expect.element(tela.getByRole("row", { name: /^Imposto retido na fonte 1 de 1 .* s / })).toBeVisible();
  });

  it("mantém a conta aberta depois de aprender de novo", async () => {
    const tela = monta();
    await tela.getByRole("button", { name: "Aprender e predizer" }).click();
    await tela.getByRole("button", { name: "Imposto retido na fonte" }).click();

    await tela.getByRole("button", { name: "Papel de 2025" }).click();
    await page.getByRole("menuitemradio", { name: "Ignorar" }).click();

    const conta = tela.getByRole("region", { name: "Conta de Imposto retido na fonte" });
    // a conta já é do aprendizado novo: 2025 ficou com a coluna vazia
    await expect.element(conta.getByRole("row", { name: /^Soma predizer \S+ ignorado explica / })).toBeVisible();
  });

  it("avisa quando nenhum ano fica em Explicar", async () => {
    const tela = monta();
    await tela.getByRole("button", { name: "Aprender e predizer" }).click();
    await expect.element(tela.getByRole("status")).not.toBeInTheDocument();

    for (const ano of [2025, 2024, 2023, 2022]) {
      await tela.getByRole("button", { name: `Papel de ${ano}` }).click();
      await page.getByRole("menuitemradio", { name: "Predizer" }).click();
    }

    await expect.element(tela.getByRole("status").getByText(/^Nenhum ano em Explicar/)).toBeVisible();
    await expect.element(tela.getByRole("row", { name: /^Imposto retido na fonte sem ano em Explicar/ })).toBeVisible();
  });

  it("esconde na matriz os anos ignorados mais antigos, e o usuário os revela", async () => {
    const tela = monta();
    await tela.getByRole("radiogroup", { name: "2022" }).getByRole("radio", { name: "Ignorar" }).click();
    await tela.getByRole("radiogroup", { name: "2023" }).getByRole("radio", { name: "Ignorar" }).click();
    await tela.getByRole("button", { name: "Aprender e predizer" }).click();
    await expect.element(tela.getByRole("columnheader", { name: /^2024 / })).toBeVisible();
    await expect.element(tela.getByRole("columnheader", { name: /^2023 / })).not.toBeInTheDocument();

    await tela.getByRole("button", { name: "Mostrar os 2 anos anteriores" }).click();

    await expect.element(tela.getByRole("columnheader", { name: /^2022 / })).toBeVisible();
    await expect.element(tela.getByRole("button", { name: /^Mostrar/ })).not.toBeInTheDocument();
  });

  it("revela os anos antigos com o papel do ano mostrado mais antigo, e aprende de novo", async () => {
    const tela = monta();
    await tela.getByRole("radiogroup", { name: "2022" }).getByRole("radio", { name: "Ignorar" }).click();
    await tela.getByRole("radiogroup", { name: "2023" }).getByRole("radio", { name: "Ignorar" }).click();
    await tela.getByRole("button", { name: "Aprender e predizer" }).click();
    await expect.element(tela.getByRole("button", { name: "Papel de 2024" })).toHaveTextContent("Explicar");

    await tela.getByRole("button", { name: "Mostrar os 2 anos anteriores" }).click();

    await expect.element(tela.getByRole("button", { name: "Papel de 2023" })).toHaveTextContent("Explicar");
    await expect.element(tela.getByRole("button", { name: "Papel de 2022" })).toHaveTextContent("Explicar");
    // 2022 entra no aprendizado: o imposto do ano aparece, e bate
    await expect.element(tela.getByRole("row", { name: /^Imposto retido na fonte .*21\.000,00 bate$/ })).toBeVisible();
  });

  it("segue mostrando o ano antigo que o usuário ignora na matriz", async () => {
    const tela = monta();
    await tela.getByRole("button", { name: "Aprender e predizer" }).click();

    await tela.getByRole("button", { name: "Papel de 2022" }).click();
    await page.getByRole("menuitemradio", { name: "Ignorar" }).click();

    await expect.element(tela.getByRole("button", { name: "Papel de 2022" })).toHaveTextContent("Ignorar");
  });

  it("leva junto o seletor de papel aberto quando o usuário rola a tela", async () => {
    const fixture = TestBed.createComponent(PredicaoInforme);
    (fixture.nativeElement as HTMLElement).style.height = "400px";
    fixture.detectChanges();
    const tela = page.elementLocator(fixture.nativeElement);
    await tela.getByRole("button", { name: "Aprender e predizer" }).click();
    const botao = tela.getByRole("button", { name: "Papel de 2024" });
    await botao.click();
    const menu = page.getByRole("menu", { name: "Papel de 2024" });
    await expect.element(menu).toBeVisible();
    const distancia = () => menu.element().getBoundingClientRect().top - botao.element().getBoundingClientRect().top;
    const antes = distancia();

    // pouco, antes do cabeçalho da matriz grudar no topo: o botão sobe junto com a tela
    (fixture.nativeElement as HTMLElement).scrollTop = 20;

    await expect.poll(distancia).toBe(antes);
  });

  it("mostra na matriz o ano ignorado do meio", async () => {
    const tela = monta();
    await tela.getByRole("radiogroup", { name: "2024" }).getByRole("radio", { name: "Ignorar" }).click();
    await tela.getByRole("button", { name: "Aprender e predizer" }).click();

    await expect.element(tela.getByRole("columnheader", { name: /^2024 / })).toBeVisible();
  });

  it("rola a matriz e a conta juntas para os lados, com os anos alinhados e o começo das linhas parado", async () => {
    const fixture = TestBed.createComponent(PredicaoInforme);
    const host = fixture.nativeElement as HTMLElement;
    host.style.width = "900px";
    fixture.detectChanges();
    const tela = page.elementLocator(host);
    await tela.getByRole("button", { name: "Aprender e predizer" }).click();
    await tela.getByRole("button", { name: "Imposto retido na fonte" }).click();
    const conta = tela.getByRole("region", { name: "Conta de Imposto retido na fonte" });
    await expect.element(conta.getByRole("rowheader", { name: "Q900" })).toBeVisible();
    const esquerda = (l: Locator) => l.element().getBoundingClientRect().left;
    const naMatriz = tela.getByRole("columnheader", { name: /^2023 / }).first();
    const naConta = conta.getByRole("columnheader", { name: /^2023 / });
    const campo = tela.getByRole("rowheader", { name: "Imposto retido na fonte" });
    const verba = conta.getByRole("rowheader", { name: "Q900" });
    const antes = { ano: esquerda(naMatriz), campo: esquerda(campo), verba: esquerda(verba) };
    expect(esquerda(naConta)).toBe(antes.ano);

    host.scrollLeft = 200;

    await expect.poll(() => esquerda(naMatriz)).toBe(antes.ano - 200);
    expect(esquerda(naConta)).toBe(antes.ano - 200);
    expect(esquerda(campo)).toBeLessThanOrEqual(antes.campo);
    expect(esquerda(campo)).toBe(esquerda(verba));
  });

  it("mostra na conta a coluna vazia do ano ignorado, como a matriz", async () => {
    const tela = monta();
    await tela.getByRole("radiogroup", { name: "2024" }).getByRole("radio", { name: "Ignorar" }).click();
    await tela.getByRole("button", { name: "Aprender e predizer" }).click();
    await tela.getByRole("button", { name: "Imposto retido na fonte" }).click();

    const conta = tela.getByRole("region", { name: "Conta de Imposto retido na fonte" });
    await expect.element(conta.getByRole("columnheader", { name: "2024", exact: true })).toBeVisible();
    await expect.element(conta.getByRole("row", { name: /^Soma predizer 30\.000,00 explica 27\.000,00 ignorado explica 23\.000,00/ }))
      .toBeVisible();
  });

  it("mostra na conta a descrição da rubrica ao lado do código", async () => {
    const tela = monta();
    await tela.getByRole("button", { name: "Aprender e predizer" }).click();
    await tela.getByRole("button", { name: "Imposto retido na fonte" }).click();

    await expect.element(tela.getByRole("row", { name: /^Q900 IRRF / })).toBeVisible();
  });
});
