import { Component } from "@angular/core";
import { inject } from "@angular/core";
import { signal } from "@angular/core";
import { Confirmation } from "./confirmation/confirmation";
import { DropZone } from "./drop-zone/drop-zone";
import { ApresentaFicha } from "./estencil/apresenta-ficha";
import { ESTENCEIS } from "./estencil/estenceis";
import type { Ficha } from "./estencil/ficha";
import { Pipeline } from "./estencil/pipeline";
import { EstencilZero } from "./estencil/zero";
import { EstencilOfuscadora } from "./ofuscacao/estencil-ofuscadora";

type Estado =
  | { readonly etapa: "drop" }
  | { readonly etapa: "confirmacao"; readonly file: File; readonly ficha: Ficha };

@Component({
  imports: [Confirmation, DropZone, ApresentaFicha],
  selector: "app-root",
  templateUrl: "./app.html",
})
export class App {
  private readonly pipeline = new Pipeline(inject(ESTENCEIS));
  // spike(#21): os finais ficam fora da lista; o modo escolhe o final
  private readonly zero = new EstencilZero();
  private readonly ofuscadora = new EstencilOfuscadora();

  protected readonly estado = signal<Estado>({ etapa: "drop" });
  /** Armado por Alt+clique na área de soltar; vale para um arquivo só. */
  protected readonly ofuscando = signal(false);
  private salvando = false;

  protected async recebe(file: File): Promise<void> {
    const final = this.ofuscando() ? this.ofuscadora : this.zero;
    this.ofuscando.set(false);
    const ficha = await this.pipeline.extrai(file, final);
    this.estado.set({ etapa: "confirmacao", file, ficha });
  }

  protected async confirma(file: File, ficha: Ficha): Promise<void> {
    // impede gravação dupla por clique repetido em Confirmar
    if (this.salvando) return;
    this.salvando = true;
    try {
      await ficha.salva(file);
      this.estado.set({ etapa: "drop" });
    } finally {
      this.salvando = false;
    }
  }

  protected cancela(): void {
    this.estado.set({ etapa: "drop" });
  }
}
