import { Component } from "@angular/core";
import { computed } from "@angular/core";
import { input } from "@angular/core";
import { model } from "@angular/core";
import { MatFormField } from "@angular/material/form-field";
import { MatHint } from "@angular/material/form-field";
import { MatLabel } from "@angular/material/form-field";
import { MatInput } from "@angular/material/input";
import { Conteudo } from "../../confirmation/conteudo";
import { SemCaixa } from "../../confirmation/sem-caixa";
import { Preservadas } from "../../ofuscacao/preservadas";
import type { Pdf } from "../../pdf/pdf";
import { VisualizadorPdf } from "../../pdf/visualizador";
import type { Formulario } from "../estencil";
import type { ComplementoOfuscadora } from "./ofuscadora";
import type { DadosExtraidosOfuscadora } from "./ofuscadora";

@Component({
  selector: "app-estencil-ofuscadora-form",
  hostDirectives: [SemCaixa],
  imports: [Conteudo, MatFormField, MatHint, MatInput, MatLabel, VisualizadorPdf],
  template: `
    @if (pdf(); as pdf) {
      <app-visualizador-pdf [pdf]="pdf"/>
    }
    <app-conteudo>
    <mat-form-field appearance="outline" subscriptSizing="dynamic">
      <mat-label>Palavras preservadas</mat-label>
      <textarea #campo matInput rows="8"
        [value]="complemento().preservadas"
        (input)="complemento.set({ preservadas: campo.value })"></textarea>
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
export class EstencilOfuscadoraForm implements Formulario<DadosExtraidosOfuscadora, ComplementoOfuscadora> {
  // a ofuscadora não extrai nada para mostrar: o extraído fica só pelo contrato
  readonly extraido = input.required<DadosExtraidosOfuscadora>();
  readonly complemento = model.required<ComplementoOfuscadora>();
  readonly pdf = input<Pdf>();

  /** Os itens escritos errado, cada um com o motivo. */
  protected readonly erros = computed(() => new Preservadas(this.complemento().preservadas).erros);
}
