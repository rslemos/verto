import { Component } from "@angular/core";
import { input } from "@angular/core";
import { model } from "@angular/core";
import { MatFormField } from "@angular/material/form-field";
import { MatLabel } from "@angular/material/form-field";
import { MatInput } from "@angular/material/input";
import type { Formulario } from "./estencil";
import type { ComplementoEstencilZero } from "./zero";
import type { DadosExtraidosEstencilZero } from "./zero";

@Component({
  selector: "app-estencil-zero-form",
  imports: [MatFormField, MatLabel, MatInput],
  template: `
    <mat-form-field appearance="outline" subscriptSizing="dynamic">
      <mat-label>Observação</mat-label>
      <textarea #campo matInput rows="8"
        [value]="complemento().observacao"
        (input)="complemento.set({ observacao: campo.value })"></textarea>
    </mat-form-field>
  `,
  styles: [`
    mat-form-field {
      width: 100%;
    }
  `],
})
export class EstencilZeroForm implements Formulario<DadosExtraidosEstencilZero, ComplementoEstencilZero> {
  // o zero não extrai nada para mostrar: o extraído fica só pelo contrato
  readonly extraido = input.required<DadosExtraidosEstencilZero>();
  readonly complemento = model.required<ComplementoEstencilZero>();
}
