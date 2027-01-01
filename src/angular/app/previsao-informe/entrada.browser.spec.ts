import { Component } from "@angular/core";
import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import type { AnoDoAcervo } from "./acervo-da-previsao";
import type { LancamentosPorRubrica } from "./acervo-da-previsao";
import type { PagamentosPorTipo } from "./acervo-da-previsao";
import { Entrada } from "./entrada";
import { papelInicial } from "./entrada";
import type { Papel } from "./entrada";

const ANOS: AnoDoAcervo[] = [
  { ano: 2026, pagamentos: 24, informe: false },
  { ano: 2025, pagamentos: 31, informe: true },
  { ano: 2024, pagamentos: 0, informe: false },
  { ano: 2023, pagamentos: 1, informe: true },
  { ano: 2022, pagamentos: 0, informe: true },
];

// como o caso de uso usa a entrada: com os papéis de partida, e contando os pedidos de aprendizado
@Component({
  imports: [Entrada],
  template: `
    <div style="overflow: auto" [style.height]="altura()">
      <app-entrada-previsao [anos]="anos()" [pagamentos]="pagamentos" [lancamentos]="lancamentos"
        [(papeis)]="papeis" (aprende)="pedidos = pedidos + 1"/>
    </div>
  `,
})
class Hospedeiro {
  readonly anos = signal<readonly AnoDoAcervo[]>(ANOS);
  readonly papeis = signal<ReadonlyMap<number, Papel>>(new Map(ANOS.map(a => [a.ano, papelInicial(a)])));
  readonly altura = signal("auto");
  readonly pagamentos: PagamentosPorTipo = new Map([
    [2026, new Map([["adiantamento", 11], ["mensal", 12], ["sem-tipo", 1]])],
    [2023, new Map([["plr", 1]])],
  ]);
  readonly lancamentos: LancamentosPorRubrica = new Map([
    [2026, new Map([["Q777", 1]])],
    [2025, new Map([["Q001", 12], ["Q900", 2400]])],
    [2023, new Map([["Q001", 1], ["Q130", 2]])],
  ]);
  pedidos = 0;
}

function monta(anos = ANOS, altura = "auto") {
  const fixture = TestBed.createComponent(Hospedeiro);
  fixture.componentInstance.anos.set(anos);
  fixture.componentInstance.altura.set(altura);
  fixture.componentInstance.papeis.set(new Map(anos.map(a => [a.ano, papelInicial(a)])));
  fixture.detectChanges();
  return { tela: page.elementLocator(fixture.nativeElement), hospedeiro: fixture.componentInstance };
}

const ano = (tela: ReturnType<typeof monta>["tela"], numero: number) =>
  tela.getByRole("radiogroup", { name: String(numero) });
const linha = (tela: ReturnType<typeof monta>["tela"], numero: number) =>
  tela.getByRole("listitem").filter({ hasText: String(numero) });
const resumo = (tela: ReturnType<typeof monta>["tela"]) => {
  const card = tela.getByRole("region", { name: "O que entra no aprendizado" });
  const textos = (papel: "term" | "definition") => card.getByRole(papel).elements().map(e => e.textContent);
  const numeros = textos("definition");
  return Object.fromEntries(textos("term").map((nome, i) => [nome, numeros[i]]));
};

describe("Entrada", () => {
  it("começa cada ano no papel mais forte que ele aceita", async () => {
    const { tela } = monta();

    await expect.element(ano(tela, 2026).getByRole("radio", { name: "Previsão" })).toBeChecked();
    await expect.element(ano(tela, 2025).getByRole("radio", { name: "Exemplo" })).toBeChecked();
    await expect.element(ano(tela, 2024).getByRole("radio", { name: "Ignorado" })).toBeChecked();
  });

  it("não oferece o ano sem informe como exemplo, e avisa", async () => {
    const { tela } = monta();

    await expect.element(ano(tela, 2026).getByRole("radio", { name: "Exemplo" })).not.toBeInTheDocument();
    await expect.element(tela.getByText("Sem informe importado: não serve de exemplo.")).toBeVisible();
    await expect.element(tela.getByText("24 pagamentos · sem informe")).toBeVisible();
  });

  it("só deixa ignorado o ano sem pagamento, e avisa", async () => {
    const { tela } = monta();

    await expect.element(ano(tela, 2024).getByRole("radio")).toHaveLength(1);
    await expect.element(linha(tela, 2024).getByText("Faltam dados: nenhum pagamento importado deste ano.")).toBeVisible();
  });

  it("só deixa ignorado o ano com informe e sem pagamento", async () => {
    const { tela } = monta();

    await expect.element(ano(tela, 2022).getByRole("radio")).toHaveLength(1);
    await expect.element(ano(tela, 2022).getByRole("radio", { name: "Ignorado" })).toBeChecked();
    await expect.element(linha(tela, 2022).getByText("só o informe")).toBeVisible();
  });

  it("mostra a quantidade de pagamentos, no singular quando é um", async () => {
    const { tela } = monta();

    await expect.element(tela.getByText("31 pagamentos", { exact: true })).toBeVisible();
    await expect.element(tela.getByText("1 pagamento", { exact: true })).toBeVisible();
  });

  it("mostra quantos pagamentos de cada tipo o ano tem", async () => {
    const { tela } = monta();

    const tipos = tela.getByRole("list", { name: "Pagamentos de 2026" }).getByRole("listitem");
    await expect.element(tipos).toHaveLength(3);
    expect(tipos.elements().map(tipo => tipo.textContent)).toEqual(["12× mensal", "11× adiantamento", "1× sem tipo"]);
  });

  it("guarda o papel escolhido pelo usuário", async () => {
    const { tela, hospedeiro } = monta();

    await ano(tela, 2025).getByRole("radio", { name: "Ignorado" }).click();

    expect(hospedeiro.papeis().get(2025)).toBe("ignorado");
  });

  it("resume o que entra no aprendizado, e acompanha os papéis", async () => {
    const { tela } = monta();
    await expect.poll(() => resumo(tela)).toMatchObject({ "anos de Exemplo": "2", "anos em Previsão": "1" });

    await ano(tela, 2025).getByRole("radio", { name: "Previsão" }).click();

    await expect.poll(() => resumo(tela)).toMatchObject({ "anos de Exemplo": "1", "anos em Previsão": "2" });
  });

  it("resume as rubricas e os lançamentos só dos anos em Exemplo", async () => {
    const { tela } = monta();
    await expect.poll(() => resumo(tela))
      .toMatchObject({ "rubricas distintas nos exemplos": "3", "lançamentos nos exemplos": "2.415" });

    await ano(tela, 2025).getByRole("radio", { name: "Ignorado" }).click();

    await expect.poll(() => resumo(tela))
      .toMatchObject({ "rubricas distintas nos exemplos": "2", "lançamentos nos exemplos": "3" });
  });

  it("pede o aprendizado", async () => {
    const { tela, hospedeiro } = monta();

    await tela.getByRole("button", { name: "Aprender e prever" }).click();

    expect(hospedeiro.pedidos).toBe(1);
  });

  it("deixa o botão à vista quando os anos não cabem na janela", async () => {
    const { tela } = monta(ANOS, "300px");

    await expect.element(linha(tela, 2022)).not.toBeInViewport();
    await expect.element(tela.getByRole("button", { name: "Aprender e prever" })).toBeInViewport({ ratio: 1 });
  });

  it("sem nenhum exemplo, troca o botão por um aviso", async () => {
    const { tela } = monta();

    await ano(tela, 2025).getByRole("radio", { name: "Previsão" }).click();
    await ano(tela, 2023).getByRole("radio", { name: "Ignorado" }).click();

    await expect.element(tela.getByRole("button", { name: "Aprender e prever" })).not.toBeInTheDocument();
    await expect.element(tela.getByText("Escolha ao menos um ano como Exemplo.")).toBeVisible();
  });

  it("avisa quando não há nada importado", async () => {
    const { tela } = monta([]);

    await expect.element(tela.getByText("Nenhum pagamento nem informe importado.")).toBeVisible();
  });
});
