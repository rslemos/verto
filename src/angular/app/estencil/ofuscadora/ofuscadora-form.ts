import { Component } from "@angular/core";
import { computed } from "@angular/core";
import { debounced } from "@angular/core";
import { effect } from "@angular/core";
import { input } from "@angular/core";
import { model } from "@angular/core";
import { resource } from "@angular/core";
import { MatFormField } from "@angular/material/form-field";
import { MatHint } from "@angular/material/form-field";
import { MatLabel } from "@angular/material/form-field";
import { MatInput } from "@angular/material/input";
import { Conteudo } from "../../confirmation/conteudo";
import { SemCaixa } from "../../confirmation/sem-caixa";
import { Preservadas } from "../../ofuscacao/preservadas";
import { abre } from "../../pdf/pdf";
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
    @if (mostrado(); as pdf) {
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
    @if (semPrevia(); as motivo) {
      <p class="erro" role="alert">Sem prévia do ofuscado: {{ motivo }}</p>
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
  readonly extraido = input.required<DadosExtraidosOfuscadora>();
  readonly complemento = model.required<ComplementoOfuscadora>();
  readonly pdf = input<Pdf>();

  /** Os itens escritos errado, cada um com o motivo. */
  protected readonly erros = computed(() => new Preservadas(this.complemento().preservadas).erros);

  /** As palavras preservadas, quando o usuário para de digitar: cada prévia custa uma ofuscação inteira. */
  private readonly preservadas = debounced(() => this.complemento().preservadas, 300);
  /** O PDF ofuscado com as palavras preservadas do momento, o mesmo que o salvar baixa. */
  private readonly previa = resource({
    params: () => ({ ofuscacao: this.extraido().ofuscacao, preservadas: this.preservadas.value() }),
    loader: async ({ params: { ofuscacao, preservadas }, abortSignal }) => {
      const ofuscado = await ofuscacao.resultado(preservadas);
      const pdf = await abre(new Uint8Array(await ofuscado.arrayBuffer()));
      // a prévia que chega depois de outra pedida não vai à tela: ninguém mais a fecharia
      if (abortSignal.aborted) await pdf?.fecha();
      return pdf;
    },
  });
  /** A prévia; antes da primeira, ou se a ofuscação falha, o original. */
  protected readonly mostrado = computed(() => (this.previa.hasValue() ? this.previa.value() : undefined) ?? this.pdf());
  protected readonly semPrevia = computed(() => {
    const erro = this.previa.error();
    return erro && (erro instanceof Error ? erro.message : String(erro));
  });

  constructor() {
    // cada prévia é um PDF aberto: fecha quando outra entra no lugar, e quando o form sai da tela
    effect(onCleanup => {
      const previa = this.previa.hasValue() ? this.previa.value() : undefined;
      onCleanup(() => void previa?.fecha());
    });
  }
}
