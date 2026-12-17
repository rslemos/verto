import { inject } from "@angular/core";
import { Database } from "../../database";
import { gravaArquivo } from "../arquivo";
import { inedito } from "../arquivo";
import type { Documento } from "../documento";
import type { DadosExtraidos } from "../estencil";
import type { Final } from "../estencil";
import type { Impedimento } from "../estencil";
import type { Ficha } from "../ficha";
import type { Sessao } from "../ficha";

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
  readonly nome = { singular: "arquivo não reconhecido", plural: "arquivos não reconhecidos" };
  readonly acao = "Importar";
  readonly andamento = "Importando";
  readonly salvo = "importado";
  private readonly db = inject(Database);

  // fica só com o arquivo que nenhum estêncil reconheceu, e não tem nenhum indício sobre ele
  async finaliza(
    documento: Documento,
    melhor: Ficha | undefined,
    sessao: Sessao<DadosExtraidosEstencilZero, ComplementoEstencilZero>,
  ): Promise<Ficha> {
    if (melhor) return melhor;
    const importado = await documento.jaImportado();
    return sessao.abreFicha({ estencilId: "zero", confianca: 0, ...(importado && { importado }) }, documento);
  }

  podeSalvar(extraido: DadosExtraidosEstencilZero): true | Impedimento {
    return inedito(extraido);
  }

  complementoInicial(): ComplementoEstencilZero {
    return { observacao: "" };
  }

  async formulario() {
    return (await import("./zero-form")).EstencilZeroForm;
  }

  async salva(
    documento: Documento,
    extraido: DadosExtraidosEstencilZero,
    { observacao }: ComplementoEstencilZero,
  ): Promise<void> {
    await this.db.transaction(async tx => {
      const id = await gravaArquivo(tx, documento, extraido.estencilId);
      await tx.execute(
        "INSERT INTO estencil_zero (arquivo_id, observacao) VALUES ($1, $2)",
        [id, observacao.trim() === "" ? null : observacao],
      );
    });
  }
}
