import { Component } from "@angular/core";
import { input } from "@angular/core";
import { model } from "@angular/core";
import { MatFormField } from "@angular/material/form-field";
import { MatLabel } from "@angular/material/form-field";
import { MatInput } from "@angular/material/input";
import type { Pdf } from "../pdf/pdf";
import { VisualizadorPdf } from "../pdf/visualizador";

@Component({
  selector: "app-estencil-zero-form",
  imports: [MatFormField, MatInput, MatLabel, VisualizadorPdf],
  template: `
    @if (pdf(); as pdf) {
      <app-visualizador-pdf [pdf]="pdf"/>
    }
    <div class="conteudo">
    <mat-form-field appearance="outline" subscriptSizing="dynamic">
      <mat-label>Observação</mat-label>
      <textarea #campo matInput rows="8"
        [value]="observacao()"
        (input)="observacao.set(campo.value)"></textarea>
    </mat-form-field>
    </div>
  `,
  styleUrl: "../confirmation/conteudo.scss",
  styles: [`
    mat-form-field {
      width: 100%;
    }
  `],
})
export class EstencilZeroForm {
  readonly observacao = model("");
  /** Só quando o arquivo é PDF. */
  readonly pdf = input<Pdf>();
}
