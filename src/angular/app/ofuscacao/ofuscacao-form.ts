import { Component } from "@angular/core";
import { model } from "@angular/core";
import { MatFormField } from "@angular/material/form-field";
import { MatHint } from "@angular/material/form-field";
import { MatLabel } from "@angular/material/form-field";
import { MatInput } from "@angular/material/input";
import { Conteudo } from "../confirmation/conteudo";

@Component({
  selector: "app-ofuscacao-form",
  imports: [Conteudo, MatFormField, MatHint, MatInput, MatLabel],
  template: `
    <app-conteudo>
    <mat-form-field appearance="outline" subscriptSizing="dynamic">
      <mat-label>Palavras preservadas</mat-label>
      <textarea #campo matInput rows="8"
        [value]="preservadas()"
        (input)="preservadas.set(campo.value)"></textarea>
      <mat-hint>Separadas por espaço; sem diferença de maiúsculas, ignorando pontuação. Rótulos do documento, nunca dados.</mat-hint>
    </mat-form-field>
    </app-conteudo>
  `,
  styles: [`
    // o Conteudo ocupa o espaço todo da confirmação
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
export class OfuscacaoForm {
  readonly preservadas = model("");
}
