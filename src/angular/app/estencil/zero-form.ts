import { Component } from "@angular/core";
import { input } from "@angular/core";
import { model } from "@angular/core";
import { MatFormField } from "@angular/material/form-field";
import { MatLabel } from "@angular/material/form-field";
import { MatInput } from "@angular/material/input";
import { LadoALado } from "../confirmation/lado-a-lado";
import type { Pdf } from "../pdf/pdf";

@Component({
  selector: "app-estencil-zero-form",
  imports: [LadoALado, MatFormField, MatLabel, MatInput],
  template: `
    <app-lado-a-lado [pdf]="pdf()">
    <mat-form-field appearance="outline" subscriptSizing="dynamic">
      <mat-label>Observação</mat-label>
      <textarea #campo matInput rows="8"
        [value]="observacao()"
        (input)="observacao.set(campo.value)"></textarea>
    </mat-form-field>
    </app-lado-a-lado>
  `,
  styles: [`
    :host {
      flex: 1;
      min-height: 0;
      display: flex;
    }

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
