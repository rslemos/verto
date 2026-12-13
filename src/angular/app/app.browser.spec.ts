import { TestBed } from "@angular/core/testing";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import { userEvent } from "vitest/browser";
import type { DbBeginResult } from "../../electron/api";
import type { DbEndResult } from "../../electron/api";
import type { DbResult } from "../../electron/api";
import type { DbValue } from "../../electron/api";
import type { ElectronApi } from "../../electron/api";
import type { TxId } from "../../electron/api";
import { App } from "./app";

interface Instrucao {
  readonly sql: string;
  readonly params: readonly DbValue[];
}

/**
 * O banco do outro lado do IPC. Guarda as instruções de cada transação confirmada.
 * A transação desfeita não deixa nada.
 * Toda consulta devolve uma linha com id 1, como o INSERT ... RETURNING id do arquivo.
 */
class BancoFalso implements ElectronApi {
  readonly confirmadas: (readonly Instrucao[])[] = [];
  private readonly abertas = new Map<TxId, Instrucao[]>();
  private ultima = 0;

  async "db:begin"(): Promise<DbBeginResult> {
    const tx = `tx${++this.ultima}`;
    this.abertas.set(tx, []);
    return { ok: true, tx };
  }

  async "db:query"(sql: string, params: readonly DbValue[], tx: TxId | null): Promise<DbResult> {
    if (tx !== null) this.abertas.get(tx)?.push({ sql, params });
    return { ok: true, rows: [{ id: 1 }], rowCount: 1 };
  }

  async "db:end"(tx: TxId, acao: "commit" | "rollback"): Promise<DbEndResult> {
    const instrucoes = this.abertas.get(tx);
    this.abertas.delete(tx);
    if (acao === "commit" && instrucoes) this.confirmadas.push(instrucoes);
    return { ok: true };
  }
}

let banco: BancoFalso;

beforeEach(() => {
  banco = new BancoFalso();
  window.api = banco;
});

function monta() {
  const fixture = TestBed.createComponent(App);
  fixture.detectChanges();
  const tela = page.elementLocator(fixture.nativeElement);
  // a janela de escolha de arquivo é do sistema: o arquivo escolhido chega pelo campo escondido que ela preenche
  const campo = tela.element().querySelector("input[type=file]");
  if (!(campo instanceof HTMLInputElement)) throw new Error("o App não mostra o campo de arquivo");
  return { tela, seletor: page.elementLocator(campo) };
}

const NOTA = new File(["só texto"], "nota.txt", { type: "text/plain" });

describe("App", () => {
  it("grava o arquivo não reconhecido com a observação do usuário", async () => {
    const { tela, seletor } = monta();

    await userEvent.upload(seletor, NOTA);
    await expect.element(tela.getByText("Não reconhecido")).toBeVisible();
    await tela.getByRole("textbox", { name: "Observação" }).fill("conferir o saldo");
    await tela.getByRole("button", { name: "Confirmar" }).click();

    await expect.element(tela.getByText("Arraste um arquivo aqui")).toBeVisible();
    expect(banco.confirmadas).toHaveLength(1);
    expect(banco.confirmadas[0]).toContainEqual({
      sql: "INSERT INTO estencil_zero (arquivo_id, observacao) VALUES ($1, $2)",
      params: [1, "conferir o saldo"],
    });
  });

  it("volta à área de soltar sem gravar nada quando o usuário cancela", async () => {
    const { tela, seletor } = monta();

    await userEvent.upload(seletor, NOTA);
    await expect.element(tela.getByText("Não reconhecido")).toBeVisible();
    await tela.getByRole("button", { name: "Cancelar" }).click();

    await expect.element(tela.getByText("Arraste um arquivo aqui")).toBeVisible();
    expect(banco.confirmadas).toHaveLength(0);
  });
});
