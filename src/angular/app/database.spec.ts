import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { DbBeginResult } from "../../electron/api";
import type { DbEndResult } from "../../electron/api";
import type { DbErrorInfo } from "../../electron/api";
import type { DbResult } from "../../electron/api";
import type { DbValue } from "../../electron/api";
import type { ElectronApi } from "../../electron/api";
import type { TxId } from "../../electron/api";
import { Database } from "./database";
import { DbError } from "./database";

type Fim = "commit" | "rollback";

/** Banco de mentira atrás do IPC: guarda o que foi feito em cada transação e falha quando mandado. */
class FakeApi implements ElectronApi {
  readonly banco = "verto_test";
  readonly consultas: { sql: string; tx: TxId | null }[] = [];
  readonly fins = new Map<TxId, Fim>();
  falhaNoBegin: DbErrorInfo | null = null;
  falhaNoFim: Partial<Record<Fim, DbErrorInfo>> = {};
  fimRejeita = false;
  private proximaTx = 1;

  async "db:query"(sql: string, _params: readonly DbValue[], tx: TxId | null): Promise<DbResult> {
    this.consultas.push({ sql, tx });
    return { ok: true, rows: [], rowCount: 0 };
  }

  async "db:begin"(): Promise<DbBeginResult> {
    if (this.falhaNoBegin) return { ok: false, error: this.falhaNoBegin };
    return { ok: true, tx: `tx${this.proximaTx++}` };
  }

  async "db:end"(tx: TxId, action: Fim): Promise<DbEndResult> {
    this.fins.set(tx, action);
    if (this.fimRejeita) throw new Error("canal IPC fechado");
    const falha = this.falhaNoFim[action];
    if (falha) return { ok: false, error: falha };
    return { ok: true };
  }
}

describe("Database.transaction", () => {
  let api: FakeApi;
  let db: Database;

  beforeEach(() => {
    api = new FakeApi();
    window.api = api;
    db = new Database();
  });

  it("confirma a transação e devolve o resultado quando o trabalho termina sem erro", async () => {
    const resultado = await db.transaction(async () => 42);

    expect(resultado).toBe(42);
    expect(api.fins.get("tx1")).toBe("commit");
  });

  it("executa as consultas do trabalho dentro da transação aberta", async () => {
    await db.transaction(async (tx) => {
      await tx.query("SELECT 1");
      await tx.execute("DELETE FROM x");
    });

    expect(api.consultas).toEqual([
      { sql: "SELECT 1", tx: "tx1" },
      { sql: "DELETE FROM x", tx: "tx1" },
    ]);
  });

  it("desfaz a transação e relança o erro quando o trabalho falha", async () => {
    const erro = new Error("falhou no meio");

    await expect(db.transaction(async () => { throw erro; })).rejects.toBe(erro);
    expect(api.fins.get("tx1")).toBe("rollback");
  });

  it("mantém o erro do trabalho quando o rollback também falha", async () => {
    api.falhaNoFim = { rollback: { message: "rollback falhou" } };
    const erro = new Error("falhou no meio");

    await expect(db.transaction(async () => { throw erro; })).rejects.toBe(erro);
  });

  it("mantém o erro do trabalho quando o canal do rollback rejeita", async () => {
    api.fimRejeita = true;
    const erro = new Error("falhou no meio");

    await expect(db.transaction(async () => { throw erro; })).rejects.toBe(erro);
  });

  it("falha ao iniciar como DbError, com os campos do Postgres, sem executar o trabalho", async () => {
    api.falhaNoBegin = { code: "53300", message: "too many connections", detail: "limite atingido" };
    let executou = false;

    const falha = db.transaction(async () => { executou = true; });

    await expect(falha).rejects.toBeInstanceOf(DbError);
    await expect(falha).rejects.toMatchObject({ code: "53300", detail: "limite atingido" });
    expect(executou).toBe(false);
  });

  it("falha ao confirmar como DbError, com os campos do Postgres", async () => {
    api.falhaNoFim = { commit: { code: "40001", message: "could not serialize access" } };

    const falha = db.transaction(async () => 42);

    await expect(falha).rejects.toBeInstanceOf(DbError);
    await expect(falha).rejects.toMatchObject({ code: "40001" });
  });
});
