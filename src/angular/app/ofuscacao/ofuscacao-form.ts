import { Component } from "@angular/core";
import { computed } from "@angular/core";
import { DestroyRef } from "@angular/core";
import { effect } from "@angular/core";
import { inject } from "@angular/core";
import { input } from "@angular/core";
import { model } from "@angular/core";
import { resource } from "@angular/core";
import { signal } from "@angular/core";
import { MatButton } from "@angular/material/button";
import { MatFormField } from "@angular/material/form-field";
import { MatHint } from "@angular/material/form-field";
import { MatLabel } from "@angular/material/form-field";
import { MatInput } from "@angular/material/input";
import { naCaixa } from "../estencil/caixa";
import type { Pdf } from "../pdf/pdf";
import type { Texto } from "../pdf/pdf";
import type { Regiao } from "../pdf/visualizador";
import { VisualizadorPdf } from "../pdf/visualizador";
import type { Retangulo } from "../pdf/visualizador";
import type { Ofuscadora } from "./ofuscadora";
import { lePreservadas } from "./preservadas";
import { normaliza } from "./preservadas";

// a ofuscação refeita a cada tecla seria pesada: espera a digitação parar
const ESPERA_MS = 300;

@Component({
  selector: "app-ofuscacao-form",
  imports: [MatButton, MatFormField, MatHint, MatInput, MatLabel, VisualizadorPdf],
  template: `
    @if (resultado(); as pdf) {
      <app-visualizador-pdf [pdf]="pdf" [regioes]="regioes()" [desenha]="desenhando()"
        (desenhada)="areas.update(a => [...a, $event])" (clicada)="removeArea($event)"/>
    }
    <div class="conteudo">
    <mat-form-field appearance="outline" subscriptSizing="dynamic">
      <mat-label>Palavras preservadas</mat-label>
      <textarea #campo matInput rows="8"
        [value]="preservadas()"
        (input)="preservadas.set(campo.value)"></textarea>
      <mat-hint>Separadas por espaço; sem diferença de maiúsculas, ignorando pontuação. Rótulos do documento, nunca dados.</mat-hint>
    </mat-form-field>
    @if (original()) {
      <section class="areas">
        <button matButton="tonal" type="button" (click)="desenhando.update(d => !d)" [attr.aria-pressed]="desenhando()">
          {{ desenhando() ? "Parar de desenhar" : "Desenhar áreas protegidas" }}
        </button>
        <p>
          {{ areas().length }} área(s). Arraste sobre o PDF para proteger o que estiver dentro; sem desenhar, clique
          numa área para tirá-la.
        </p>
        @if (palavrasDasAreas().size > 0) {
          <p class="palavras">Preservadas pelas áreas: {{ [...palavrasDasAreas()].join(" ") }}</p>
        }
      </section>
    }
    </div>
  `,
  styleUrl: "../confirmation/conteudo.scss",
  styles: [`
    :host {
      --regiao-cor: var(--color-ofuscacao);
      --regiao-fundo: rgb(145 65 172 / .2);
    }

    mat-form-field {
      width: 100%;
    }

    .areas {
      margin-top: 24px;
    }

    .palavras {
      color: var(--color-text-secondary);
    }
  `],
})
export class OfuscacaoForm {
  readonly preservadas = model("");
  /** As áreas desenhadas sobre o PDF: o texto nelas não é ofuscado (spike da #20). */
  readonly areas = model<readonly Retangulo[]>([]);
  readonly ofuscadora = input<Ofuscadora>();
  /** O PDF original, de onde saem as palavras das áreas. */
  readonly original = input<Pdf>();

  protected readonly desenhando = signal(true);
  protected readonly resultado = signal<Pdf | undefined>(undefined);
  protected readonly regioes = computed<Regiao<number>[]>(() => this.areas().map((local, chave) => ({ chave, local })));

  private readonly textos = resource({
    params: () => this.original(),
    loader: async ({ params: pdf }) => {
      const paginas = Array.from({ length: pdf.paginas }, (_, i) => pdf.textos(i + 1));
      return (await Promise.all(paginas)).flat();
    },
  });

  // com o texto do original, não do ofuscado: a área protege o que o documento diz ali
  protected readonly palavrasDasAreas = computed(() => {
    const textos: readonly Texto[] = this.textos.hasValue() ? this.textos.value() : [];
    return new Set(this.areas().flatMap(a =>
      naCaixa(textos.filter(t => t.pagina === a.pagina), [a.x, a.y, a.x + a.largura, a.y + a.altura])
        .flatMap(t => t.texto.split(/\s+/).map(normaliza).filter(p => p !== ""))));
  });

  constructor() {
    let vez = 0;
    let anterior: Pdf | undefined;
    inject(DestroyRef).onDestroy(() => void anterior?.fecha());
    effect(onCleanup => {
      const ofuscadora = this.ofuscadora();
      const preservadas = new Set([...lePreservadas(this.preservadas()), ...this.palavrasDasAreas()]);
      if (!ofuscadora) return;
      const esta = ++vez;
      const espera = setTimeout(async () => {
        ofuscadora.config = { preservadas };
        const blob = await ofuscadora.resultadoOfuscado();
        const { abre } = await import("../pdf/pdf");
        const pdf = await abre(new Uint8Array(await blob.arrayBuffer()));
        if (esta !== vez) return void pdf?.fecha();
        const velho = anterior;
        anterior = pdf;
        this.resultado.set(pdf);
        await velho?.fecha();
      }, ESPERA_MS);
      onCleanup(() => clearTimeout(espera));
    });
  }

  protected removeArea(indice: number): void {
    if (this.desenhando()) return;
    this.areas.update(areas => areas.filter((_, i) => i !== indice));
  }
}
