import { Component } from "@angular/core";
import { computed } from "@angular/core";
import { inject } from "@angular/core";
import { signal } from "@angular/core";
import { Confirmation } from "./confirmation/confirmation";
import { Download } from "./download";
import { DropZone } from "./drop-zone/drop-zone";
import { ApresentaFicha } from "./estencil/apresenta-ficha";
import { DocumentoAberto } from "./estencil/documento";
import { ESTENCEIS } from "./estencil/estenceis";
import type { Ficha } from "./estencil/ficha";
import { EstencilOfuscadoraForm } from "./estencil/ofuscadora/ofuscadora-form";
import { Pipeline } from "./estencil/pipeline";
import { EstencilZero } from "./estencil/zero/zero";
import { nomeOfuscado } from "./ofuscacao/embaralha";
import { Falsos } from "./ofuscacao/falsos";
import type { MotorOfuscadora } from "./ofuscacao/motor";
import { Preservadas } from "./ofuscacao/preservadas";
import { guardado } from "./util/guardado";

type Estado =
  | { readonly etapa: "drop" }
  | { readonly etapa: "confirmacao"; readonly documento: DocumentoAberto; readonly ficha: Ficha }
  | { readonly etapa: "ofuscacao"; readonly documento: DocumentoAberto; readonly ofuscadora: MotorOfuscadora };

@Component({
  imports: [Confirmation, DropZone, ApresentaFicha, EstencilOfuscadoraForm],
  selector: "app-root",
  templateUrl: "./app.html",
})
export class App {
  private readonly pipeline = new Pipeline(inject(ESTENCEIS), new EstencilZero());
  private readonly falsos = inject(Falsos);
  private readonly download = inject(Download);

  protected readonly estado = signal<Estado>({ etapa: "drop" });
  /** Armado por Alt+clique na área de soltar; vale para um arquivo só. */
  protected readonly ofuscando = signal(false);
  protected readonly preservadas = guardado("verto.preservadas");
  protected readonly whitelist = computed(() => new Preservadas(this.preservadas()));
  private salvando = false;

  protected async recebe(file: File): Promise<void> {
    // o App abre o documento e o fecha: o documento fica aberto enquanto a confirmação está na tela
    const documento = new DocumentoAberto(file);
    try {
      if (this.ofuscando()) {
        this.ofuscando.set(false);
        // sob demanda: a pdf-lib só é carregada por quem de fato ofusca, não na abertura do app
        const { MotorOfuscadora } = await import("./ofuscacao/motor");
        this.estado.set({ etapa: "ofuscacao", documento, ofuscadora: await MotorOfuscadora.de(documento.comoBlob(), this.falsos) });
        return;
      }
      const ficha = await this.pipeline.extrai(documento);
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

  protected async ofusca(ofuscadora: MotorOfuscadora): Promise<void> {
    // impede download duplo por clique repetido em Confirmar
    if (this.salvando) return;
    this.salvando = true;
    try {
      ofuscadora.config = { preservadas: this.whitelist() };
      this.download.baixa(await ofuscadora.resultadoOfuscado(), nomeOfuscado());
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
