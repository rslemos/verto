import { Injectable } from "@angular/core";
import { inject } from "@angular/core";
import { Database } from "./database";

@Injectable({ providedIn: "root" })
export class Arquivos {
  private readonly db = inject(Database);

  async salvaEstencilZero(file: File, observacao: string): Promise<void> {
    const dados = new Uint8Array(await file.arrayBuffer());

    await this.db.transaction(async (tx) => {
      // non-ANSI: RETURNING (SQLite 3.35+, MariaDB 10.5+)
      const [linha] = await tx.query(
        "INSERT INTO arquivo (nome, tamanho, mimetype, estencil) VALUES ($1, $2, $3, $4) RETURNING id",
        [file.name, file.size, file.type, "zero"],
      );
      const id = linha?.["id"];
      if (typeof id !== "number")
        throw new Error(`INSERT em arquivo não devolveu id numérico: ${String(id)}`);

      await tx.execute(
        "INSERT INTO arquivo_conteudo (arquivo_id, dados) VALUES ($1, $2)",
        [id, dados],
      );
      await tx.execute(
        "INSERT INTO estencil_zero (arquivo_id, observacao) VALUES ($1, $2)",
        [id, observacao.trim() === "" ? null : observacao],
      );
    });
  }
}
