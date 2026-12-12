import { Component } from "@angular/core";
import { input } from "@angular/core";
import type { Pdf } from "../pdf/pdf";
import type { Texto } from "../pdf/pdf";
import { VisualizadorPdf } from "../pdf/visualizador";

/** O leiaute de um formulário de confirmação: o conteúdo de um lado e, se houver, o PDF do outro, meio a meio. */
@Component({
  selector: "app-lado-a-lado",
  imports: [VisualizadorPdf],
  template: `
    <div class="conteudo">
      <ng-content/>
    </div>
    @if (pdf(); as pdf) {
      <app-visualizador-pdf [pdf]="pdf" [destaques]="destaques()"/>
    }
  `,
  styles: [`
    :host {
      flex: 1;
      min-height: 0;
      display: flex;
    }

    // cada lado com a sua rolagem
    .conteudo, app-visualizador-pdf {
      flex: 1 1 0;
      min-width: 0;
    }

    .conteudo {
      display: flex;
      flex-direction: column;
      padding: 20px;
      overflow: auto;
    }

    app-visualizador-pdf {
      border-left: 1px solid var(--color-border);
    }
  `],
})
export class LadoALado {
  /** Sem ele, o conteúdo ocupa tudo. */
  readonly pdf = input<Pdf>();
  readonly destaques = input<readonly Texto[]>([]);
}
