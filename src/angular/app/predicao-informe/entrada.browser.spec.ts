import { Component } from "@angular/core";
import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import type { AnoDoAcervo } from "./acervo";
import type { PagamentosPorTipo } from "./acervo";
import type { RubricasDoAno } from "./acervo";
import { Entrada } from "./entrada";
import { papelInicial } from "./entrada";
import type { Papel } from "./predicao";

const ANOS: AnoDoAcervo[] = [
  { ano: 2026, pagamentos: 24, informe: false },
  { ano: 2025, pagamentos: 31, informe: true },
  { ano: 2024, pagamentos: 0, informe: false },
  { ano: 2023, pagamentos: 1, informe: true },
];

// como o caso de uso usa a entrada: com os papéis de partida, e contando os pedidos de aprendizado
@Component({
  imports: [Entrada],
  template: `
    <app-entrada-predicao [anos]="anos()" [pagamentos]="pagamentos" [rubricas]="rubricas" [(papeis)]="papeis"
      [(mostrados)]="mostrados" (aprende)="pedidos = pedidos + 1"/>
  `,
})
class Hospedeiro {
  readonly anos = signal<readonly AnoDoAcervo[]>(ANOS);
  readonly pagamentos: PagamentosPorTipo = new Map([
    [2026, new Map<string | undefined, number>([["adiantamento", 11], ["mensal", 12], [undefined, 1]])],
    [2025, new Map<string | undefined, number>([["mensal", 12], ["ferias", 3]])],
  ]);
  readonly rubricas: ReadonlyMap<number, RubricasDoAno> = new Map([
    [2026, { lancamentos: 431, codigos: new Set(["Q001", "Q900", "Q777", "Q778"]) }],
    [2025, { lancamentos: 425, codigos: new Set(["Q001", "Q900", "Q130"]) }],
    [2023, { lancamentos: 12, codigos: new Set(["Q001", "Q777"]) }],
  ]);
  readonly papeis = signal<ReadonlyMap<number, Papel>>(new Map(ANOS.map(a => [a.ano, papelInicial(a)])));
  readonly mostrados = signal(5);
  pedidos = 0;
}

function monta(anos = ANOS) {
  const fixture = TestBed.createComponent(Hospedeiro);
  fixture.componentInstance.anos.set(anos);
  fixture.componentInstance.papeis.set(new Map(anos.map(a => [a.ano, papelInicial(a)])));
  fixture.detectChanges();
  return { tela: page.elementLocator(fixture.nativeElement), hospedeiro: fixture.componentInstance };
}

const ano = (tela: ReturnType<typeof monta>["tela"], numero: number) =>
  tela.getByRole("radiogroup", { name: String(numero) });

describe("Entrada", () => {
  it("começa cada ano no papel mais forte que ele aceita", async () => {
    const { tela } = monta();

    await expect.element(ano(tela, 2026).getByRole("radio", { name: "Predizer" })).toBeChecked();
    await expect.element(ano(tela, 2025).getByRole("radio", { name: "Explicar" })).toBeChecked();
    await expect.element(ano(tela, 2024).getByRole("radio", { name: "Ignorar" })).toBeChecked();
  });

  it("não oferece explicar o ano sem informe, e avisa", async () => {
    const { tela } = monta();

    await expect.element(ano(tela, 2026).getByRole("radio", { name: "Explicar" })).not.toBeInTheDocument();
    await expect.element(tela.getByText("Sem informe importado: não dá para explicar.")).toBeVisible();
  });

  it("só oferece ignorar o ano sem pagamento, e avisa", async () => {
    const { tela } = monta();

    await expect.element(ano(tela, 2024).getByRole("radio")).toHaveLength(1);
    await expect.element(tela.getByText("Faltam dados: nenhum pagamento importado deste ano.")).toBeVisible();
  });

  it("guarda o papel escolhido pelo usuário", async () => {
    const { tela, hospedeiro } = monta();

    await ano(tela, 2025).getByRole("radio", { name: "Ignorar" }).click();

    expect(hospedeiro.papeis().get(2025)).toBe("ignorar");
  });

  it("pede o aprendizado", async () => {
    const { tela, hospedeiro } = monta();

    await tela.getByRole("button", { name: "Aprender e predizer" }).click();

    expect(hospedeiro.pedidos).toBe(1);
  });

  it("não deixa aprender sem nenhum ano em Explicar", async () => {
    const { tela } = monta();

    await ano(tela, 2025).getByRole("radio", { name: "Predizer" }).click();
    await ano(tela, 2023).getByRole("radio", { name: "Ignorar" }).click();

    await expect.element(tela.getByRole("button", { name: "Aprender e predizer" })).toBeDisabled();
  });

  it("avisa quando não há nada importado", async () => {
    const { tela } = monta([]);

    await expect.element(tela.getByText("Nenhum pagamento nem informe importado.")).toBeVisible();
  });

  it("mostra os pagamentos de cada tipo no ano, na ordem dos tipos", async () => {
    const { tela } = monta();

    const itens = async (ano: number) => {
      const lista = tela.getByRole("list", { name: `Pagamentos de ${ano}` });
      await expect.element(lista).toBeVisible();
      return lista.getByRole("listitem").elements().map(e => e.textContent.replace(/\s+/g, " ").trim());
    };

    expect(await itens(2026)).toEqual(["12× mensal", "11× adiantamento", "1× sem tipo"]);
    expect(await itens(2025)).toEqual(["12× mensal", "3× férias"]);
  });

  it("alinha os pagamentos numa coluna própria, com 2 ou 3 papéis no ano", async () => {
    const { tela } = monta();
    const esquerda = async (ano: number) => {
      const lista = tela.getByRole("list", { name: `Pagamentos de ${ano}` });
      await expect.element(lista).toBeVisible();
      return lista.element().getBoundingClientRect().left;
    };

    // 2026 aceita 2 papéis, 2025 aceita 3
    expect(await esquerda(2026)).toBe(await esquerda(2025));
  });

  it("mostra os lançamentos e as rubricas distintas do ano", async () => {
    const { tela } = monta();

    await expect.element(tela.getByText("425 lançamentos")).toBeVisible();
    await expect.element(tela.getByText("3 rubricas distintas", { exact: true })).toBeVisible();
  });

  it("mostra no ano a predizer os hapax: os códigos que nenhum ano em Explicar tem", async () => {
    const { tela } = monta();

    // Q777 aparece em 2023, em Explicar; só Q778 é hapax
    await expect.element(tela.getByText("4 rubricas distintas", { exact: true })).toBeVisible();
    await expect.element(tela.getByText("1 hapax legomenon", { exact: true })).toBeVisible();
  });

  it("recalcula os hapax quando o usuário troca o papel de um ano", async () => {
    const { tela } = monta();

    await ano(tela, 2023).getByRole("radio", { name: "Ignorar" }).click();

    await expect.element(tela.getByText("2 hapax legomena", { exact: true })).toBeVisible();
  });

  it("mostra só os anos mais recentes, e revela os anteriores no papel de partida", async () => {
    const anos = [2026, 2025, 2024, 2023, 2022, 2021, 2020].map(ano => ({ ano, pagamentos: 12, informe: true }));
    const { tela, hospedeiro } = monta(anos);
    // os escondidos ficam em Ignorar até o usuário revelar
    hospedeiro.papeis.update(papeis => new Map([...papeis, [2021, "ignorar"], [2020, "ignorar"]]));

    await expect.element(tela.getByRole("radiogroup", { name: "2022" })).toBeVisible();
    await expect.element(tela.getByRole("radiogroup", { name: "2021" })).not.toBeInTheDocument();

    await tela.getByRole("button", { name: "Mostrar os 2 anos anteriores" }).click();

    await expect.element(ano(tela, 2020).getByRole("radio", { name: "Explicar" })).toBeChecked();
    expect(hospedeiro.mostrados()).toBe(7);
    await expect.element(tela.getByRole("button", { name: /anteriores|anterior$/ })).not.toBeInTheDocument();
  });

  it("resume o que entra no aprendizado, com o pior caso", async () => {
    const { tela } = monta();
    const resumo = tela.getByRole("region", { name: "O que entra no aprendizado" });

    // 2025 e 2023 em Explicar, 2026 a predizer: com 2 anos, só o treino de todos
    await expect.element(resumo.getByRole("definition").nth(0)).toHaveTextContent("2");
    await expect.element(resumo.getByRole("definition").nth(1)).toHaveTextContent("1");
    await expect.element(resumo.getByRole("definition").nth(2)).toHaveTextContent("1");
    await expect.element(resumo.getByText(/Pior caso: até \d+ s \(18 campos × 1 treino\)/)).toBeVisible();
  });

  it("resume no número certo: um ano no singular, nenhum por extenso", async () => {
    const { tela } = monta();
    const resumo = tela.getByRole("region", { name: "O que entra no aprendizado" });

    await ano(tela, 2026).getByRole("radio", { name: "Ignorar" }).click();
    await ano(tela, 2023).getByRole("radio", { name: "Ignorar" }).click();

    await expect.element(resumo.getByRole("term").nth(0)).toHaveTextContent("ano em Explicar");
    await expect.element(resumo.getByRole("definition").nth(1)).toHaveTextContent("nenhum");
    await expect.element(resumo.getByRole("term").nth(1)).toHaveTextContent("ano a predizer");
  });
});
