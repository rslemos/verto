import { Component } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import type { Badge } from "../estencil/estencil";
import { Confirmation } from "./confirmation";

// como o app usa a confirmação: com o formulário do estêncil projetado dentro
@Component({
  imports: [Confirmation],
  template: `
    <app-confirmation [file]="file" [badge]="badge" (confirmed)="confirmou = true" (cancelled)="cancelou = true">
      <p>formulário do estêncil</p>
    </app-confirmation>
  `,
})
class Hospedeiro {
  file = new File(["%PDF-1.7"], "contracheque.pdf", { type: "application/pdf" });
  badge: Badge = { icone: "bndes.svg", alt: "BNDES", texto: "Pagamento" };
  confirmou = false;
  cancelou = false;
}

function monta({ file, badge }: { file?: File; badge?: Badge } = {}) {
  const fixture = TestBed.createComponent(Hospedeiro);
  if (file) fixture.componentInstance.file = file;
  if (badge) fixture.componentInstance.badge = badge;
  fixture.detectChanges();
  return { hospedeiro: fixture.componentInstance, tela: page.elementLocator(fixture.nativeElement) };
}

describe("Confirmation", () => {
  it("mostra o nome, o tamanho e o tipo do arquivo, e o estêncil que o reconheceu", async () => {
    const { tela } = monta();

    await expect.element(tela.getByText("contracheque.pdf")).toBeVisible();
    await expect.element(tela.getByText("8 bytes")).toBeVisible();
    await expect.element(tela.getByText("application/pdf")).toBeVisible();
    await expect.element(tela.getByText("Pagamento")).toBeVisible();
  });

  it("mostra o ícone do estêncil com o seu texto alternativo", async () => {
    const { tela } = monta();

    await expect.element(tela.getByRole("img", { name: "BNDES" })).toBeVisible();
  });

  it("mostra só o texto quando o estêncil não tem ícone", async () => {
    const { tela } = monta({ badge: { texto: "Não reconhecido" } });

    await expect.element(tela.getByText("Não reconhecido")).toBeVisible();
    expect(tela.getByRole("img").query()).toBeNull();
  });

  it("diz quando o tipo do arquivo é desconhecido", async () => {
    const { tela } = monta({ file: new File(["x"], "sem-extensao") });

    await expect.element(tela.getByText("tipo desconhecido")).toBeVisible();
  });

  it("mostra o formulário do estêncil", async () => {
    const { tela } = monta();

    await expect.element(tela.getByText("formulário do estêncil")).toBeVisible();
  });

  it("avisa quando o usuário confirma", async () => {
    const { hospedeiro, tela } = monta();

    await tela.getByRole("button", { name: "Confirmar" }).click();

    expect(hospedeiro.confirmou).toBe(true);
    expect(hospedeiro.cancelou).toBe(false);
  });

  it("avisa quando o usuário cancela", async () => {
    const { hospedeiro, tela } = monta();

    await tela.getByRole("button", { name: "Cancelar" }).click();

    expect(hospedeiro.cancelou).toBe(true);
    expect(hospedeiro.confirmou).toBe(false);
  });
});
