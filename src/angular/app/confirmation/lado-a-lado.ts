import { Component } from "@angular/core";
import { input } from "@angular/core";
import { model } from "@angular/core";
import { output } from "@angular/core";
import type { Pdf } from "../pdf/pdf";
import { VisualizadorPdf } from "../pdf/visualizador";
import type { Regiao } from "../pdf/visualizador";
import type { Retangulo } from "../pdf/visualizador";

/** O leiaute de um formulário de confirmação: o conteúdo de um lado e, se houver, o PDF do outro, meio a meio. */
@Component({
  selector: "app-lado-a-lado",
  imports: [VisualizadorPdf],
  template: `
    <div class="conteudo">
      <ng-content/>
    </div>
    @if (pdf(); as pdf) {
      <app-visualizador-pdf [pdf]="pdf" [regioes]="regioes()" [(apontada)]="apontada" [desenha]="desenha()"
        (clicada)="clicada.emit($event)" (desenhada)="desenhada.emit($event)"/>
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
export class LadoALado<K> {
  /** Sem ele, o conteúdo ocupa tudo. */
  readonly pdf = input<Pdf>();
  readonly regioes = input<readonly Regiao<K>[]>([]);
  readonly apontada = model<K | undefined>(undefined);
  readonly clicada = output<K>();
  readonly desenha = input(false);
  readonly desenhada = output<Retangulo>();
}
