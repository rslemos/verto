import { Injectable } from "@angular/core";
import { inject } from "@angular/core";
import { Database } from "./database";
import { gravaArquivo } from "./estencil/arquivo";
import type { DadosExtraidosFeriasBndes } from "./estencil/bndes/ferias";
import type { DadosExtraidosPagamentoBndes } from "./estencil/bndes/pagamento";
import type { TipoDePagamento } from "./estencil/bndes/tipo-pagamento";

@Injectable({ providedIn: "root" })
export class Arquivos {
  private readonly db = inject(Database);

  async salvaEstencilZero(file: File, observacao: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      const id = await gravaArquivo(tx, file, "zero");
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
      const id = await gravaArquivo(tx, file, extraido.estencilId);
      await tx.execute(
        "INSERT INTO estencil_pagamento_bndes (arquivo_id, tipo, json_extraido) VALUES ($1, $2, $3)",
        [id, tipo ?? null, JSON.stringify(extraido)],
      );
    });
  }

  async salvaEstencilFeriasBndes(file: File, extraido: DadosExtraidosFeriasBndes): Promise<void> {
    await this.db.transaction(async (tx) => {
      const id = await gravaArquivo(tx, file, extraido.estencilId);
      await tx.execute(
        "INSERT INTO estencil_ferias_bndes (arquivo_id, json_extraido) VALUES ($1, $2)",
        [id, JSON.stringify(extraido)],
      );
    });
  }
}
