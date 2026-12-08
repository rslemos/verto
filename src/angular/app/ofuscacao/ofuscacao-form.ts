import { Component } from "@angular/core";
import { model } from "@angular/core";
import { MatFormField } from "@angular/material/form-field";
import { MatHint } from "@angular/material/form-field";
import { MatLabel } from "@angular/material/form-field";
import { MatInput } from "@angular/material/input";

@Component({
  selector: "app-ofuscacao-form",
  imports: [MatFormField, MatHint, MatLabel, MatInput],
  template: `
    <mat-form-field appearance="outline" subscriptSizing="dynamic">
      <mat-label>Palavras preservadas</mat-label>
      <textarea #campo matInput rows="8"
        [value]="preservadas()"
        (input)="preservadas.set(campo.value)"></textarea>
      <mat-hint>Separadas por espaço; sem diferença de maiúsculas, ignorando pontuação. Rótulos do documento, nunca dados.</mat-hint>
    </mat-form-field>
  `,
  styles: [`
    mat-form-field {
      width: 100%;
    }
  `],
})
export class OfuscacaoForm {
  readonly preservadas = model("");
}
