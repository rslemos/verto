import { readFile } from "node:fs/promises";
import { readdir } from "node:fs/promises";
import { pid } from "node:process";
import { Client } from "pg";
import { inject } from "vitest";
import { onTestFailed } from "vitest";
import { onTestFinished } from "vitest";
import type { DbRow } from "../electron/api";
import { abrePglite } from "../electron/pglite";
import { connectPostgres } from "../electron/postgres";
import type { Postgres } from "../electron/postgres";

declare module "vitest" {
  export interface ProvidedContext {
    /** Fornecido por execucao.ts, o globalSetup. */
    execucao: string;
  }
}

const HOST = process.env["PGHOST"] ?? "/var/run/postgresql";
const PREFIXO = "verto_test_";
const MODELO = `${PREFIXO}modelo`;
const DIRETORIO_SQL = "db";
// Qualquer número fixo serve: só precisa ser o mesmo em todos os processos de teste.
const TRAVA_DO_MODELO = 7_000_001;

async function comManutencao<T>(trabalho: (client: Client) => Promise<T>): Promise<T> {
  const client = new Client({ host: HOST, database: "postgres" });
  await client.connect();
  try {
    return await trabalho(client);
  } finally {
    await client.end();
  }
}

/** A única porta para apagar banco nos testes: recusa qualquer nome que não seja de teste. */
async function apaga(client: Client, nome: string): Promise<void> {
  if (!nome.startsWith(PREFIXO))
    throw new Error(`Recusado apagar ${nome}: só bancos ${PREFIXO}* podem ser apagados pelos testes`);
  await client.query(`DROP DATABASE IF EXISTS "${nome}" WITH (FORCE)`);
}

async function preparaModelo(client: Client, execucao: string): Promise<void> {
  const { rows } = await client.query<{ execucao: string | null }>(
    "SELECT shobj_description(oid, 'pg_database') AS execucao FROM pg_database WHERE datname = $1",
    [MODELO],
  );
  if (rows[0]?.execucao === execucao) return;

  const sobras = await client.query<{ datname: string }>(
    "SELECT datname FROM pg_database WHERE datname LIKE $1",
    [`${PREFIXO}%`],
  );
  for (const { datname } of sobras.rows) await apaga(client, datname);

  await client.query(`CREATE DATABASE "${MODELO}"`);
  const modelo = new Client({ host: HOST, database: MODELO });
  await modelo.connect();
  try {
    const scripts = (await readdir(DIRETORIO_SQL)).filter(f => /^\d{4}_up\.sql$/.test(f)).sort();
    for (const script of scripts) await modelo.query(await readFile(`${DIRETORIO_SQL}/${script}`, "utf8"));
  } finally {
    await modelo.end();
  }
  await client.query(`COMMENT ON DATABASE "${MODELO}" IS '${execucao}'`);
}

let modeloPronto: Promise<void> | undefined;

/** O primeiro processo da execução limpa as sobras da anterior e monta o modelo; os outros esperam na trava. */
function garanteModelo(): Promise<void> {
  modeloPronto ??= comManutencao(async (client) => {
    await client.query("SELECT pg_advisory_lock($1)", [TRAVA_DO_MODELO]);
    try {
      await preparaModelo(client, inject("execucao"));
    } finally {
      await client.query("SELECT pg_advisory_unlock($1)", [TRAVA_DO_MODELO]);
    }
  });
  return modeloPronto;
}

let contador = 0;

/**
 * Cria, a partir do modelo, um banco só para o teste que chama. Se o teste passa, o banco é apagado no fim; se falha,
 * fica para investigação e o nome vai na mensagem de erro.
 */
export async function bancoDeTeste(): Promise<string> {
  await garanteModelo();
  const nome = `${PREFIXO}${pid}_${++contador}`;
  await comManutencao(client => client.query(`CREATE DATABASE "${nome}" TEMPLATE "${MODELO}"`));

  onTestFailed(({ task }) => {
    for (const erro of task.result?.errors ?? []) erro.message += `\n\nBanco mantido para investigação: ${nome}`;
  });
  onTestFinished(async ({ task }) => {
    if (task.result?.state === "pass") await comManutencao(client => apaga(client, nome));
  });
  return nome;
}

/** Acesso ao banco como o do app, num banco só deste teste. */
export async function postgresDeTeste(): Promise<Postgres> {
  // Conexão ociosa fecha logo, para o banco poder ser apagado no fim do teste sem derrubar ninguém.
  return connectPostgres({ host: HOST, database: await bancoDeTeste(), idleTimeoutMillis: 1 });
}

const JANELA = 1;

/**
 * Liga o `window.api` a um banco exclusivo do teste, pelo mesmo caminho do app, mas sem o IPC.
 * Devolve uma função de consulta direta ao banco, para o teste conferir o que foi gravado.
 */
export async function bancoNaJanela(): Promise<(sql: string) => Promise<DbRow[]>> {
  // Com VERTO_TESTE_PGLITE, o banco do teste é um PGlite só na memória: roda sem servidor nenhum.
  const postgres = process.env["VERTO_TESTE_PGLITE"]
    ? await abrePglite({ diretorioSql: DIRETORIO_SQL })
    : await postgresDeTeste();
  window.api = {
    banco: "verto_test",
    "db:query": (sql, params, tx) => postgres.query(JANELA, sql, params, tx),
    "db:begin": () => postgres.begin(JANELA),
    "db:end": (tx, action) => postgres.end(JANELA, tx, action),
  };
  return async sql => {
    const resultado = await postgres.query(JANELA, sql, [], null);
    if (!resultado.ok) throw new Error(resultado.error.message);
    return resultado.rows;
  };
}
