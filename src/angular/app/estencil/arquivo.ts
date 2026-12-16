import type { Queryable } from "../database";
import type { Documento } from "./documento";
import type { Importado } from "./documento";
import type { DadosExtraidos } from "./estencil";
import type { Impedimento } from "./estencil";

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

/**
 * Procura o arquivo gravado com o mesmo conteúdo.
 * O estêncil que o gravou vem pelo nome dado ao id, ou pelo próprio id, se o estêncil não existe mais.
 */
export async function procuraImportado(
  db: Queryable,
  conteudo: Blob,
  nomes: ReadonlyMap<string, string>,
): Promise<Importado | undefined> {
  const hash = await sha256(new Uint8Array(await conteudo.arrayBuffer()));
  const [linha] = await db.query("SELECT criado_em, estencil FROM arquivo WHERE sha256 = $1", [hash]);
  if (!linha) return undefined;
  const quando = linha["criado_em"];
  const estencilId = linha["estencil"];
  if (!(quando instanceof Date) || typeof estencilId !== "string")
    throw new Error(`SELECT em arquivo devolveu linha inesperada: ${String(quando)}, ${String(estencilId)}`);
  return { quando, estencil: nomes.get(estencilId) ?? estencilId };
}

/** `true` se o arquivo é inédito; senão, o impedimento do duplicado (o conteúdo de outro arquivo já gravado). */
export function inedito({ importado }: DadosExtraidos): true | Impedimento {
  if (!importado) return true;
  const data = importado.quando.toLocaleDateString("pt-BR");
  const hora = importado.quando.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return {
    motivo: "duplicado",
    // a quebra fica sempre no mesmo lugar: a mensagem é longa para o rodapé e para o resumo
    mensagem: `Arquivo já importado em ${data} às ${hora},\ncomo ${importado.estencil}.`,
  };
}
