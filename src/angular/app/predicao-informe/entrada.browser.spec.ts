import { Component } from "@angular/core";
import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import type { AnoDoAcervo } from "./acervo-da-predicao";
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
  template: `<app-entrada-predicao [anos]="anos()" [(papeis)]="papeis" (aprende)="pedidos = pedidos + 1"/>`,
})
class Hospedeiro {
  readonly anos = signal<readonly AnoDoAcervo[]>(ANOS);
  readonly papeis = signal<ReadonlyMap<number, Papel>>(new Map(ANOS.map(a => [a.ano, papelInicial(a)])));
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
    await expect.element(tela.getByText("24 pagamentos · sem informe")).toBeVisible();
  });

  it("só oferece ignorar o ano sem pagamento, e avisa", async () => {
    const { tela } = monta();

    await expect.element(ano(tela, 2024).getByRole("radio")).toHaveLength(1);
    await expect.element(tela.getByText("Faltam dados: nenhum pagamento importado deste ano.")).toBeVisible();
  });

  it("mostra a quantidade de pagamentos, no singular quando é um", async () => {
    const { tela } = monta();

    await expect.element(tela.getByText("31 pagamentos", { exact: true })).toBeVisible();
    await expect.element(tela.getByText("1 pagamento", { exact: true })).toBeVisible();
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
});
