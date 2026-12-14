import type { Queryable } from "../database";
import type { Documento } from "./documento";

/**
 * Grava o arquivo (metadados e conteúdo) e devolve o id do registro.
 * O estêncil usa esse id ao gravar os dados extraídos.
 */
export async function gravaArquivo(tx: Queryable, documento: Documento, estencilId: string): Promise<number> {
  const arquivo = documento.comoBlob();
  const dados = new Uint8Array(await arquivo.arrayBuffer());
  // non-ANSI: RETURNING (SQLite 3.35+, MariaDB 10.5+)
  const [linha] = await tx.query(
    "INSERT INTO arquivo (nome, tamanho, mimetype, estencil) VALUES ($1, $2, $3, $4) RETURNING id",
    [documento.nome, arquivo.size, arquivo.type, estencilId],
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
