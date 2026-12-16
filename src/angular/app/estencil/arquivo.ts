import type { Queryable } from "../database";
import type { Documento } from "./documento";

/** O SHA-256 do conteúdo, em hexadecimal, como na coluna `arquivo.sha256`. */
async function sha256(dados: Uint8Array<ArrayBuffer>): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", dados));
  return Array.from(hash, byte => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * Grava o arquivo (metadados, hash e conteúdo) e devolve o id do registro.
 * O estêncil usa esse id ao gravar os dados extraídos.
 * O banco recusa o conteúdo já gravado.
 */
export async function gravaArquivo(tx: Queryable, documento: Documento, estencilId: string): Promise<number> {
  const arquivo = documento.comoBlob();
  const dados = new Uint8Array(await arquivo.arrayBuffer());
  // non-ANSI: RETURNING (SQLite 3.35+, MariaDB 10.5+)
  const [linha] = await tx.query(
    "INSERT INTO arquivo (nome, tamanho, mimetype, estencil, sha256) VALUES ($1, $2, $3, $4, $5) RETURNING id",
    [documento.nome, arquivo.size, arquivo.type, estencilId, await sha256(dados)],
  );
  const id = linha?.["id"];
  if (typeof id !== "number")
    throw new Error(`INSERT em arquivo não devolveu id numérico: ${String(id)}`);

  await tx.execute(
    "INSERT INTO arquivo_conteudo (arquivo_id, dados) VALUES ($1, $2)",
    [id, dados],
  );
  return id;
}
