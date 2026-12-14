import { Component } from "@angular/core";
import { input } from "@angular/core";
import { model } from "@angular/core";
import { MatFormField } from "@angular/material/form-field";
import { MatLabel } from "@angular/material/form-field";
import { MatInput } from "@angular/material/input";
import { Conteudo } from "../confirmation/conteudo";
import type { Pdf } from "../pdf/pdf";
import { VisualizadorPdf } from "../pdf/visualizador";
import type { Formulario } from "./estencil";
import type { ComplementoEstencilZero } from "./zero";
import type { DadosExtraidosEstencilZero } from "./zero";

@Component({
  selector: "app-estencil-zero-form",
  imports: [Conteudo, MatFormField, MatInput, MatLabel, VisualizadorPdf],
  template: `
    @if (pdf(); as pdf) {
      <app-visualizador-pdf [pdf]="pdf"/>
    }
    <app-conteudo>
    <mat-form-field appearance="outline" subscriptSizing="dynamic">
      <mat-label>Observação</mat-label>
      <textarea #campo matInput rows="8"
        [value]="complemento().observacao"
        (input)="complemento.set({ observacao: campo.value })"></textarea>
    </mat-form-field>
    </app-conteudo>
  `,
  styles: [`
    // o PDF à esquerda, o conteúdo à direita
    :host {
      flex: 1;
      min-width: 0;
      display: flex;
    }

    mat-form-field {
      width: 100%;
    }
  `],
})
export class EstencilZeroForm implements Formulario<DadosExtraidosEstencilZero, ComplementoEstencilZero> {
  // o zero não extrai nada para mostrar: o extraído fica só pelo contrato
  readonly extraido = input.required<DadosExtraidosEstencilZero>();
  readonly complemento = model.required<ComplementoEstencilZero>();
  readonly pdf = input<Pdf>();
}
