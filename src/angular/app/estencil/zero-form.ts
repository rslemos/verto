import { Component } from "@angular/core";
import { model } from "@angular/core";
import { MatFormField } from "@angular/material/form-field";
import { MatLabel } from "@angular/material/form-field";
import { MatInput } from "@angular/material/input";

@Component({
  selector: "app-estencil-zero-form",
  imports: [MatFormField, MatLabel, MatInput],
  template: `
    <mat-form-field appearance="outline" subscriptSizing="dynamic">
      <mat-label>Observação</mat-label>
      <textarea #campo matInput rows="8"
        [value]="observacao()"
        (input)="observacao.set(campo.value)"></textarea>
    </mat-form-field>
  `,
  styles: [`
    mat-form-field {
      width: 100%;
    }
  `],
})
export class EstencilZeroForm {
  readonly observacao = model("");
}
