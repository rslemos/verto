import { Injectable } from "@angular/core";
import { inject } from "@angular/core";
import { Database } from "./database";
import type { Queryable } from "./database";
import type { DadosExtraidosFeriasBndes } from "./estencil/bndes/ferias";
import type { DadosExtraidosPagamentoBndes } from "./estencil/bndes/pagamento";
import type { TipoDePagamento } from "./estencil/bndes/tipo-pagamento";

@Injectable({ providedIn: "root" })
export class Arquivos {
  private readonly db = inject(Database);

  async salvaEstencilZero(file: File, observacao: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      const id = await this.salvaArquivo(tx, file, "zero");
      await tx.execute(
        "INSERT INTO estencil_zero (arquivo_id, observacao) VALUES ($1, $2)",
        [id, observacao.trim() === "" ? null : observacao],
      );
    });
  }

  async salvaEstencilPagamentoBndes(
    file: File,
    extraido: DadosExtraidosPagamentoBndes,
    tipo: TipoDePagamento | undefined,
  ): Promise<void> {
    await this.db.transaction(async (tx) => {
      const id = await this.salvaArquivo(tx, file, extraido.estencilId);
      await tx.execute(
        "INSERT INTO estencil_pagamento_bndes (arquivo_id, tipo, json_extraido) VALUES ($1, $2, $3)",
        [id, tipo ?? null, JSON.stringify(extraido)],
      );
    });
  }

  async salvaEstencilFeriasBndes(file: File, extraido: DadosExtraidosFeriasBndes): Promise<void> {
    await this.db.transaction(async (tx) => {
      const id = await this.salvaArquivo(tx, file, extraido.estencilId);
      await tx.execute(
        "INSERT INTO estencil_ferias_bndes (arquivo_id, json_extraido) VALUES ($1, $2)",
        [id, JSON.stringify(extraido)],
      );
    });
  }

  /** Grava o arquivo e o conteúdo dele, e devolve o id, para o estêncil prender o que extraiu. */
  private async salvaArquivo(tx: Queryable, file: File, estencil: string): Promise<number> {
    const dados = new Uint8Array(await file.arrayBuffer());
    // non-ANSI: RETURNING (SQLite 3.35+, MariaDB 10.5+)
    const [linha] = await tx.query(
      "INSERT INTO arquivo (nome, tamanho, mimetype, estencil) VALUES ($1, $2, $3, $4) RETURNING id",
      [file.name, file.size, file.type, estencil],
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
}
