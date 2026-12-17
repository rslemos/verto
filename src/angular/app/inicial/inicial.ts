import { Component } from "@angular/core";
import { inject } from "@angular/core";
import { DropZone } from "../drop-zone/drop-zone";
import { Entrega } from "../importacao/entrega";

@Component({
  imports: [DropZone],
  selector: "app-inicial",
  template: `<app-drop-zone (filesSelected)="importa($event)"/>`,
})
export class Inicial {
  private readonly entrega = inject(Entrega);

  protected async importa(arquivos: readonly File[]): Promise<void> {
    await this.entrega.entrega(arquivos);
  }
}
