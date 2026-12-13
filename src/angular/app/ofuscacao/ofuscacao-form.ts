import { Component } from "@angular/core";
import { input } from "@angular/core";
import { model } from "@angular/core";
import { MatFormField } from "@angular/material/form-field";
import { MatHint } from "@angular/material/form-field";
import { MatLabel } from "@angular/material/form-field";
import { MatInput } from "@angular/material/input";
import type { Formulario } from "../estencil/estencil";
import type { ComplementoOfuscadora } from "./estencil-ofuscadora";
import type { DadosExtraidosOfuscadora } from "./estencil-ofuscadora";

@Component({
  selector: "app-ofuscacao-form",
  imports: [MatFormField, MatHint, MatLabel, MatInput],
  template: `
    @if (extraido().rotulos.length > 0) {
      <p>Rótulos preservados pelo estêncil: {{ extraido().rotulos.join(", ") }}</p>
    }
    <mat-form-field appearance="outline" subscriptSizing="dynamic">
      <mat-label>Palavras preservadas</mat-label>
      <textarea #campo matInput rows="8"
        [value]="complemento().preservadas"
        (input)="complemento.set({ preservadas: campo.value })"></textarea>
      <mat-hint>Separadas por espaço; sem diferença de maiúsculas, ignorando pontuação. Rótulos do documento, nunca dados.</mat-hint>
    </mat-form-field>
  `,
  styles: [`
    mat-form-field {
      width: 100%;
    }
  `],
})
export class OfuscacaoForm implements Formulario<DadosExtraidosOfuscadora, ComplementoOfuscadora> {
  readonly extraido = input.required<DadosExtraidosOfuscadora>();
  readonly complemento = model.required<ComplementoOfuscadora>();
}
