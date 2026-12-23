import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { readdir } from "node:fs/promises";
import * as path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { types } from "@electric-sql/pglite";
import type { Results } from "@electric-sql/pglite";
import type { DbBeginResult } from "./api";
import type { DbEndResult } from "./api";
import type { DbErrorInfo } from "./api";
import type { DbResult } from "./api";
import type { DbValue } from "./api";
import type { TxId } from "./api";
import type { Postgres } from "./postgres";

interface OpenTx {
  owner: number;
  timer: NodeJS.Timeout;
  tail: Promise<unknown>;
  solta: () => void;
}

interface ErroDoPglite {
  code?: unknown;
  message: string;
  detail?: unknown;
  constraint?: unknown;
  table?: unknown;
  column?: unknown;
}

function texto(valor: unknown): string | undefined {
  return typeof valor === "string" ? valor : undefined;
}

function toErrorInfo(e: unknown): DbErrorInfo {
  if (e instanceof Error) {
    const erro: ErroDoPglite = e;
    return {
      code: texto(erro.code),
      message: erro.message,
      detail: texto(erro.detail),
      constraint: texto(erro.constraint),
      table: texto(erro.table),
      column: texto(erro.column),
    };
  }

  return { message: String(e) };
}

function fail(code: string, message: string): { ok: false; error: DbErrorInfo } {
  return { ok: false, error: { code, message } };
}

/** Aplica os scripts de `db/` em ordem, como o `npm run db:dev:reset` faz no servidor. */
async function migra(db: PGlite, diretorioSql: string): Promise<void> {
  const scripts = (await readdir(diretorioSql)).filter(f => /^\d{4}_up\.sql$/.test(f)).sort();
  for (const script of scripts) await db.exec(await readFile(path.join(diretorioSql, script), "utf8"));
}

interface PgliteOptions {
  /** Diretório do banco; sem ele, o banco fica só na memória. */
  dataDir?: string;
  /** De onde vêm os scripts `NNNN_up.sql`, aplicados quando o banco ainda está vazio. */
  diretorioSql: string;
  idleTxMs?: number;
}

/**
 * O mesmo contrato do `connectPostgres`, sobre um Postgres embutido (WASM) que guarda tudo num diretório.
 * O PGlite tem uma conexão só: uma transação aberta trava o banco inteiro até terminar, inclusive para as consultas
 * de fora dela, que senão veriam o que ainda não teve commit.
 */
export async function abrePglite(options: PgliteOptions): Promise<Postgres & { fecha(): Promise<void> }> {
  const { dataDir, diretorioSql, idleTxMs = 30_000 } = options;
  // Os mesmos tipos que o connectPostgres entrega: DATE e INT8 como string, BYTEA como Buffer.
  const db = await PGlite.create({
    ...(dataDir === undefined ? {} : { dataDir }),
    parsers: {
      [types.DATE]: (valor: string) => valor,
      [types.INT8]: (valor: string) => valor,
      [types.BYTEA]: (valor: string) => Buffer.from(valor.slice(2), "hex"),
    },
  });

  const vazio = await db.query<{ tabelas: number }>(
    "SELECT count(*)::int AS tabelas FROM information_schema.tables WHERE table_schema = 'public'");
  if (vazio.rows[0]?.tabelas === 0) await migra(db, diretorioSql);

  let cauda: Promise<void> = Promise.resolve();

  /** Espera a vez de usar a conexão; quem recebe a vez tem que chamar a função devolvida para passá-la adiante. */
  function vez(): Promise<() => void> {
    let solta!: () => void;
    const fim = new Promise<void>(resolve => (solta = resolve));
    const anterior = cauda;
    cauda = anterior.then(() => fim);
    return anterior.then(() => solta);
  }

  const txs = new Map<TxId, OpenTx>();

  function arm(id: TxId): NodeJS.Timeout {
    return setTimeout(() => abandon(id), idleTxMs).unref();
  }

  function enqueue<T>(tx: OpenTx, command: () => Promise<T>): Promise<T> {
    const run = tx.tail.then(command);
    tx.tail = run.catch(() => undefined);
    return run;
  }

  /** Sem conexão para derrubar: o ROLLBACK é explícito, e só depois dele a conexão fica livre. */
  function abandon(id: TxId): void {
    const tx = txs.get(id);
    if (!tx) return;
    txs.delete(id);
    clearTimeout(tx.timer);
    void enqueue(tx, () => db.exec("ROLLBACK")).catch(() => undefined).finally(tx.solta);
  }

  function resultado(result: Results<Record<string, unknown>>): DbResult {
    return { ok: true, rows: result.rows, rowCount: result.rowCount ?? null };
  }

  async function query(owner: number, sql: string, params: readonly DbValue[], id: TxId | null): Promise<DbResult> {
    try {
      if (id === null) {
        const solta = await vez();
        try {
          return resultado(await db.query(sql, [...params]));
        } finally {
          solta();
        }
      }
      const tx = txs.get(id);
      if (!tx || tx.owner !== owner) return fail("VERTO_TX", `Transação desconhecida ou encerrada: ${id}`);
      clearTimeout(tx.timer);
      const result = await enqueue(tx, () => db.query<Record<string, unknown>>(sql, [...params]));
      tx.timer = arm(id);
      return resultado(result);
    } catch (e) {
      return { ok: false, error: toErrorInfo(e) };
    }
  }

  async function begin(owner: number): Promise<DbBeginResult> {
    const solta = await vez();
    try {
      await db.exec("BEGIN");
    } catch (e) {
      solta();
      return { ok: false, error: toErrorInfo(e) };
    }
    const id: TxId = randomUUID();
    txs.set(id, { owner, timer: arm(id), tail: Promise.resolve(), solta });
    return { ok: true, tx: id };
  }

  async function end(owner: number, id: TxId, action: "commit" | "rollback"): Promise<DbEndResult> {
    const tx = txs.get(id);
    if (!tx || tx.owner !== owner) return fail("VERTO_TX", `Transação desconhecida ou encerrada: ${id}`);
    txs.delete(id);
    clearTimeout(tx.timer);
    try {
      const result = await enqueue(tx, () => db.query(action === "commit" ? "COMMIT" : "ROLLBACK"));
      if (action === "commit" && result.command === "ROLLBACK") {
        return fail("VERTO_TX_ABORTED", "A transação já estava abortada; o COMMIT virou ROLLBACK");
      }
      return { ok: true };
    } catch (e) {
      await db.exec("ROLLBACK").catch(() => undefined);
      return { ok: false, error: toErrorInfo(e) };
    } finally {
      tx.solta();
    }
  }

  function releaseOwner(owner: number): void {
    for (const [id, tx] of [...txs]) {
      if (tx.owner === owner) abandon(id);
    }
  }

  /** Sem fechar, o próximo início tem que se recuperar como de uma queda (e as sequências pulam números). */
  async function fecha(): Promise<void> {
    for (const id of [...txs.keys()]) abandon(id);
    const solta = await vez();
    try {
      await db.close();
    } finally {
      solta();
    }
  }

  return { query, begin, end, releaseOwner, fecha };
}
