import { inject } from "@angular/core";
import { Database } from "../database";
import { gravaArquivo } from "./arquivo";
import type { Documento } from "./documento";
import type { DadosExtraidos } from "./estencil";
import type { Final } from "./estencil";
import type { Marcas } from "./estencil";

export interface DadosExtraidosEstencilZero extends DadosExtraidos {
  readonly estencilId: "zero";
}

/** Informações extras dadas pelo usuário sobre um arquivo não reconhecido: uma observação livre. */
export interface ComplementoEstencilZero {
  readonly observacao: string;
}

export class EstencilZero implements Final<DadosExtraidosEstencilZero, ComplementoEstencilZero> {
  readonly id = "zero" as const;
  readonly badge = { texto: "Não reconhecido" };
  private readonly db = inject(Database);

  // fica só com o arquivo que nenhum estêncil reconheceu, e não tem nenhum indício sobre ele
  tentaExtrair(documento: Documento, vencedor: undefined): Promise<DadosExtraidosEstencilZero>;
  tentaExtrair(documento: Documento, vencedor: Marcas): Promise<undefined>;
  async tentaExtrair(_documento: Documento, vencedor: Marcas | undefined): Promise<DadosExtraidosEstencilZero | undefined> {
    return vencedor ? undefined : { estencilId: "zero", confianca: 0 };
  }

  complementoInicial(): ComplementoEstencilZero {
    return { observacao: "" };
  }

  async formulario() {
    return (await import("./zero-form")).EstencilZeroForm;
  }

  async salva(
    arquivo: File,
    extraido: DadosExtraidosEstencilZero,
    { observacao }: ComplementoEstencilZero,
  ): Promise<void> {
    await this.db.transaction(async tx => {
      const id = await gravaArquivo(tx, arquivo, extraido.estencilId);
      await tx.execute(
        "INSERT INTO estencil_zero (arquivo_id, observacao) VALUES ($1, $2)",
        [id, observacao.trim() === "" ? null : observacao],
      );
    });
  }
}
