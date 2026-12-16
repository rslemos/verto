import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { postgresDeTeste } from "../testing/banco";
import type { Postgres } from "./postgres";

const JANELA = 1;
const OUTRA_JANELA = 2;

describe("acesso ao banco", () => {
  let postgres: Postgres;

  async function nomes(): Promise<unknown[]> {
    const resultado = await postgres.query(JANELA, "SELECT nome FROM arquivo ORDER BY id", [], null);
    if (!resultado.ok) throw new Error(resultado.error.message);
    return resultado.rows.map(linha => linha["nome"]);
  }

  async function abre(dono = JANELA): Promise<string> {
    const inicio = await postgres.begin(dono);
    if (!inicio.ok) throw new Error(inicio.error.message);
    return inicio.tx;
  }

  // cada teste grava um arquivo só: um hash fixo basta
  const INSERE = `INSERT INTO arquivo (nome, tamanho, mimetype, estencil, sha256) VALUES ($1, 1, '', 'zero', '${"0".repeat(64)}')`;

  beforeEach(async () => {
    postgres = await postgresDeTeste();
  });

  it("começa com a estrutura de db/ e sem dados", async () => {
    expect(await nomes()).toEqual([]);
  });

  it("devolve as linhas de uma consulta fora de transação", async () => {
    await postgres.query(JANELA, INSERE, ["a.pdf"], null);

    expect(await nomes()).toEqual(["a.pdf"]);
  });

  it("devolve datas como texto, sem passar por fuso horário", async () => {
    const resultado = await postgres.query(JANELA, "SELECT DATE '2026-01-31' AS dia", [], null);

    expect(resultado).toMatchObject({ ok: true, rows: [{ dia: "2026-01-31" }] });
  });

  it("mostra a todos o que foi feito na transação depois do commit", async () => {
    const tx = await abre();
    await postgres.query(JANELA, INSERE, ["a.pdf"], tx);
    expect(await nomes()).toEqual([]);

    expect(await postgres.end(JANELA, tx, "commit")).toEqual({ ok: true });
    expect(await nomes()).toEqual(["a.pdf"]);
  });

  it("desfaz no rollback o que foi feito na transação", async () => {
    const tx = await abre();
    await postgres.query(JANELA, INSERE, ["a.pdf"], tx);

    expect(await postgres.end(JANELA, tx, "rollback")).toEqual({ ok: true });
    expect(await nomes()).toEqual([]);
  });

  it("entrega o erro do Postgres com código e restrição", async () => {
    const resultado = await postgres.query(
      JANELA, "INSERT INTO estencil_zero (arquivo_id) VALUES (999)", [], null);

    expect(resultado).toMatchObject({
      ok: false,
      error: { code: "23503", constraint: "estencil_zero_arquivo_id_fkey", table: "estencil_zero" },
    });
  });

  it("avisa quando o commit vira rollback porque a transação já tinha falhado", async () => {
    const tx = await abre();
    await postgres.query(JANELA, INSERE, ["a.pdf"], tx);
    await postgres.query(JANELA, "SELECT 1/0", [], tx);

    expect(await postgres.end(JANELA, tx, "commit")).toMatchObject({ ok: false, error: { code: "VERTO_TX_ABORTED" } });
    expect(await nomes()).toEqual([]);
  });

  it("não deixa uma janela usar a transação de outra", async () => {
    const tx = await abre(JANELA);

    expect(await postgres.query(OUTRA_JANELA, "SELECT 1", [], tx)).toMatchObject({ ok: false, error: { code: "VERTO_TX" } });
    expect(await postgres.end(OUTRA_JANELA, tx, "commit")).toMatchObject({ ok: false, error: { code: "VERTO_TX" } });
    expect(await postgres.end(JANELA, tx, "rollback")).toEqual({ ok: true });
  });

  it("desfaz as transações de uma janela que foi embora", async () => {
    const tx = await abre();
    await postgres.query(JANELA, INSERE, ["a.pdf"], tx);

    postgres.releaseOwner(JANELA);

    expect(await postgres.end(JANELA, tx, "commit")).toMatchObject({ ok: false, error: { code: "VERTO_TX" } });
    expect(await nomes()).toEqual([]);
  });
});
