import { Component } from "@angular/core";
import { input } from "@angular/core";
import { model } from "@angular/core";
import { MatFormField } from "@angular/material/form-field";
import { MatHint } from "@angular/material/form-field";
import { MatLabel } from "@angular/material/form-field";
import { MatInput } from "@angular/material/input";
import { Conteudo } from "../confirmation/conteudo";
import { SemCaixa } from "../confirmation/sem-caixa";

@Component({
  selector: "app-ofuscacao-form",
  hostDirectives: [SemCaixa],
  imports: [Conteudo, MatFormField, MatHint, MatInput, MatLabel],
  template: `
    <app-conteudo>
    <mat-form-field appearance="outline" subscriptSizing="dynamic">
      <mat-label>Palavras preservadas</mat-label>
      <textarea #campo matInput rows="8"
        [value]="preservadas()"
        (input)="preservadas.set(campo.value)"></textarea>
      <mat-hint>Separadas por espaço; "frase entre aspas" só passa inteira; /regex/ passa o trecho que casa inteiro (com grupos de captura, só o capturado); s/regex/troca/ troca o trecho; # comenta até o fim da linha. Com alguma maiúscula, diferencia maiúsculas; a pontuação é ignorada. Rótulos do documento, nunca dados.</mat-hint>
    </mat-form-field>
    @for (erro of erros(); track $index) {
      <p class="erro" role="alert">{{ erro }}</p>
    }
    </app-conteudo>
  `,
  styles: [`
    mat-form-field {
      width: 100%;
    }

    .erro {
      margin: 4px 0 0;
      color: var(--mat-sys-error);
      font: var(--mat-sys-body-medium);
    }
  `],
})
export class OfuscacaoForm {
  readonly preservadas = model("");
  /** Os itens escritos errado, cada um com o motivo. */
  readonly erros = input<readonly string[]>([]);
}
