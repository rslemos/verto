import { Component } from "@angular/core";
import { inject } from "@angular/core";
import { signal } from "@angular/core";
import { Confirmation } from "../confirmation/confirmation";
import { Database } from "../database";
import { DropZone } from "../drop-zone/drop-zone";
import { ApresentaFicha } from "../estencil/apresenta-ficha";
import { procuraImportado } from "../estencil/arquivo";
import { DocumentoAberto } from "../estencil/documento";
import { ESTENCEIS } from "../estencil/estenceis";
import type { Ficha } from "../estencil/ficha";
import { EstencilOfuscadora } from "../estencil/ofuscadora/ofuscadora";
import { Pipeline } from "../estencil/pipeline";
import { EstencilZero } from "../estencil/zero/zero";

type Estado =
  | { readonly etapa: "drop" }
  | { readonly etapa: "confirmacao"; readonly documento: DocumentoAberto; readonly ficha: Ficha };

@Component({
  imports: [Confirmation, DropZone, ApresentaFicha],
  selector: "app-importacao",
  templateUrl: "./importacao.html",
})
export class Importacao {
  private readonly normal = new Pipeline(inject(ESTENCEIS), new EstencilZero());
  // a ofuscadora ainda não usa o vencedor: nenhum estêncil precisa ler o arquivo
  private readonly ofuscar = new Pipeline([], new EstencilOfuscadora());
  private readonly db = inject(Database);

  protected readonly estado = signal<Estado>({ etapa: "drop" });
  /** Armado por Alt+clique na área de soltar; vale para um arquivo só. */
  protected readonly ofuscando = signal(false);
  private salvando = false;

  protected async recebe(file: File): Promise<void> {
    // a importação abre o documento e o fecha: o documento fica aberto enquanto a confirmação está na tela
    const documento = new DocumentoAberto(file, conteudo => procuraImportado(this.db, conteudo));
    const pipeline = this.ofuscando() ? this.ofuscar : this.normal;
    this.ofuscando.set(false);
    try {
      const ficha = await pipeline.extrai(documento);
      this.estado.set({ etapa: "confirmacao", documento, ficha });
    } catch (erro) {
      await documento[Symbol.asyncDispose]();
      throw erro;
    }
  }

  protected async confirma(ficha: Ficha): Promise<void> {
    // impede gravação dupla por clique repetido em Confirmar
    if (this.salvando) return;
    this.salvando = true;
    try {
      await ficha.salva();
      await this.volta();
    } finally {
      this.salvando = false;
    }
  }

  protected async cancela(): Promise<void> {
    await this.volta();
  }

  /** Volta à área de soltar. O documento da confirmação, se houver, é fechado. */
  private async volta(): Promise<void> {
    const estado = this.estado();
    this.estado.set({ etapa: "drop" });
    if (estado.etapa !== "drop") await estado.documento[Symbol.asyncDispose]();
  }
}
