import { Injectable } from "@angular/core";
import { inject } from "@angular/core";
import { Database } from "./database";
import { gravaArquivo } from "./estencil/arquivo";
import type { DadosExtraidosFeriasBndes } from "./estencil/bndes/ferias";

@Injectable({ providedIn: "root" })
export class Arquivos {
  private readonly db = inject(Database);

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
