import { TestBed } from "@angular/core/testing";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { DbRow } from "../../electron/api";
import type { Postgres } from "../../electron/postgres";
import { postgresDeTeste } from "../../testing/banco";
import { Arquivos } from "./arquivos";

const JANELA = 1;

describe("Arquivos", () => {
  let postgres: Postgres;
  let arquivos: Arquivos;

  async function consulta(sql: string): Promise<DbRow[]> {
    const resultado = await postgres.query(JANELA, sql, [], null);
    if (!resultado.ok) throw new Error(resultado.error.message);
    return resultado.rows;
  }

  beforeEach(async () => {
    postgres = await postgresDeTeste();
    // O mesmo caminho do app, só que sem o IPC no meio.
    window.api = {
      "db:query": (sql, params, tx) => postgres.query(JANELA, sql, params, tx),
      "db:begin": () => postgres.begin(JANELA),
      "db:end": (tx, action) => postgres.end(JANELA, tx, action),
    };
    arquivos = TestBed.inject(Arquivos);
  });

  it("grava o arquivo, o conteúdo e a observação do estêncil zero", async () => {
    const conteudo = new Uint8Array([0x25, 0x50, 0x44, 0x46]);
    const file = new File([conteudo], "extrato.pdf", { type: "application/pdf" });

    await arquivos.salvaEstencilZero(file, "conferir saldo");

    expect(await consulta("SELECT nome, tamanho, mimetype, estencil FROM arquivo")).toEqual([
      { nome: "extrato.pdf", tamanho: 4, mimetype: "application/pdf", estencil: "zero" },
    ]);
    expect(await consulta("SELECT dados FROM arquivo_conteudo")).toEqual([{ dados: Buffer.from(conteudo) }]);
    expect(await consulta("SELECT observacao FROM estencil_zero")).toEqual([{ observacao: "conferir saldo" }]);
  });

  it("grava observação em branco como nula", async () => {
    await arquivos.salvaEstencilZero(new File(["x"], "a.pdf"), "  \n ");

    expect(await consulta("SELECT observacao FROM estencil_zero")).toEqual([{ observacao: null }]);
  });
});
