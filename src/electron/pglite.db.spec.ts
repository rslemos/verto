import { mkdtemp } from "node:fs/promises";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import * as path from "node:path";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { onTestFinished } from "vitest";
import { abrePglite } from "./pglite";
import type { Postgres } from "./postgres";

const JANELA = 1;
const OUTRA_JANELA = 2;

describe("acesso ao banco pelo PGlite", () => {
  let banco: Postgres;

  async function nomes(): Promise<unknown[]> {
    const resultado = await banco.query(JANELA, "SELECT nome FROM arquivo ORDER BY id", [], null);
    if (!resultado.ok) throw new Error(resultado.error.message);
    return resultado.rows.map(linha => linha["nome"]);
  }

  async function abre(dono = JANELA): Promise<string> {
    const inicio = await banco.begin(dono);
    if (!inicio.ok) throw new Error(inicio.error.message);
    return inicio.tx;
  }

  // cada teste grava um arquivo só: um hash fixo basta
  const INSERE = `INSERT INTO arquivo (nome, tamanho, mimetype, estencil, sha256) VALUES ($1, 1, '', 'zero', '${"0".repeat(64)}')`;

  beforeEach(async () => {
    banco = await abrePglite({ diretorioSql: "db" });
  });

  it("começa com a estrutura de db/ e sem dados", async () => {
    expect(await nomes()).toEqual([]);
  });

  it("devolve as linhas de uma consulta fora de transação", async () => {
    await banco.query(JANELA, INSERE, ["a.pdf"], null);

    expect(await nomes()).toEqual(["a.pdf"]);
  });

  it("devolve datas como texto, sem passar por fuso horário", async () => {
    const resultado = await banco.query(JANELA, "SELECT DATE '2026-01-31' AS dia", [], null);

    expect(resultado).toMatchObject({ ok: true, rows: [{ dia: "2026-01-31" }] });
  });

  it("faz quem está fora da transação esperar o commit, e então mostra o que foi feito", async () => {
    const tx = await abre();
    await banco.query(JANELA, INSERE, ["a.pdf"], tx);
    const deFora = nomes();

    expect(await banco.end(JANELA, tx, "commit")).toEqual({ ok: true });
    expect(await deFora).toEqual(["a.pdf"]);
  });

  it("faz uma transação esperar o fim da outra", async () => {
    const primeira = await abre(JANELA);
    let segundaAberta = false;
    const segunda = abre(OUTRA_JANELA).then(tx => {
      segundaAberta = true;
      return tx;
    });
    await banco.query(JANELA, INSERE, ["a.pdf"], primeira);
    expect(segundaAberta).toBe(false);

    await banco.end(JANELA, primeira, "commit");
    expect(await banco.end(OUTRA_JANELA, await segunda, "commit")).toEqual({ ok: true });
  });

  it("desfaz no rollback o que foi feito na transação", async () => {
    const tx = await abre();
    await banco.query(JANELA, INSERE, ["a.pdf"], tx);

    expect(await banco.end(JANELA, tx, "rollback")).toEqual({ ok: true });
    expect(await nomes()).toEqual([]);
  });

  it("entrega o erro do Postgres com código e restrição", async () => {
    const resultado = await banco.query(
      JANELA, "INSERT INTO estencil_zero (arquivo_id) VALUES (999)", [], null);

    expect(resultado).toMatchObject({
      ok: false,
      error: { code: "23503", constraint: "estencil_zero_arquivo_id_fkey", table: "estencil_zero" },
    });
  });

  it("avisa quando o commit vira rollback porque a transação já tinha falhado", async () => {
    const tx = await abre();
    await banco.query(JANELA, INSERE, ["a.pdf"], tx);
    await banco.query(JANELA, "SELECT 1/0", [], tx);

    expect(await banco.end(JANELA, tx, "commit")).toMatchObject({ ok: false, error: { code: "VERTO_TX_ABORTED" } });
    expect(await nomes()).toEqual([]);
  });

  it("não deixa uma janela usar a transação de outra", async () => {
    const tx = await abre(JANELA);

    expect(await banco.query(OUTRA_JANELA, "SELECT 1", [], tx)).toMatchObject({ ok: false, error: { code: "VERTO_TX" } });
    expect(await banco.end(OUTRA_JANELA, tx, "commit")).toMatchObject({ ok: false, error: { code: "VERTO_TX" } });
    expect(await banco.end(JANELA, tx, "rollback")).toEqual({ ok: true });
  });

  it("desfaz as transações de uma janela que foi embora", async () => {
    const tx = await abre();
    await banco.query(JANELA, INSERE, ["a.pdf"], tx);

    banco.releaseOwner(JANELA);

    expect(await banco.end(JANELA, tx, "commit")).toMatchObject({ ok: false, error: { code: "VERTO_TX" } });
    expect(await nomes()).toEqual([]);
  });

  it("guarda os dados no diretório e os acha de novo ao reabrir", async () => {
    const diretorio = await mkdtemp(path.join(tmpdir(), "verto-pglite-"));
    onTestFinished(() => rm(diretorio, { recursive: true, force: true }));
    const primeiro = await abrePglite({ dataDir: diretorio, diretorioSql: "db" });
    await primeiro.query(JANELA, INSERE, ["a.pdf"], null);
    await primeiro.fecha();

    banco = await abrePglite({ dataDir: diretorio, diretorioSql: "db" });

    expect(await nomes()).toEqual(["a.pdf"]);
  });
});
