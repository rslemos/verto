import { Component } from "@angular/core";
import { model } from "@angular/core";
import { MatFormField } from "@angular/material/form-field";
import { MatLabel } from "@angular/material/form-field";
import { MatInput } from "@angular/material/input";
import type { ComplementoEstencilZero } from "./zero";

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
export class EstencilZeroForm {
  readonly complemento = model.required<ComplementoEstencilZero>();
}
