import { Component } from "@angular/core";
import { computed } from "@angular/core";
import { input } from "@angular/core";
import { model } from "@angular/core";
import { signal } from "@angular/core";
import { viewChild } from "@angular/core";
import { MatOption } from "@angular/material/select";
import { MatSelect } from "@angular/material/select";
import { MatSelectTrigger } from "@angular/material/select";
import { Cortado } from "../util/cortado";

/** Uma fórmula como a tela a escreve, com a quantidade de termos. */
export interface FormulaEscrita {
  readonly texto: string;
  readonly termos: number;
}

/**
 * A fórmula aprendida de um campo, em até 3 linhas; a que não cabe se abre inteira quando o usuário pede.
 * Com mais de uma, a fórmula fica num combo; na lista, cada opção também vai até 3 linhas.
 */
@Component({
  imports: [Cortado, MatOption, MatSelect, MatSelectTrigger],
  selector: "app-formula",
  template: `
    @if (formulas().length > 1) {
      <mat-select [(value)]="escolhida" [aria-label]="'Soma de ' + campo()">
        <mat-select-trigger>
          <div appCortado class="texto" [class.fechada]="!aberta()">{{ escolhida() + 1 }} de {{ formulas().length }}: {{ atual()?.texto }}</div>
        </mat-select-trigger>
        @for (formula of formulas(); track $index) {
          <mat-option [value]="$index">
            <div class="texto opcao fechada">{{ $index + 1 }} de {{ formulas().length }}: {{ formula.texto }}</div>
          </mat-option>
        }
      </mat-select>
    } @else {
      <div appCortado class="texto" [class.fechada]="!aberta()">{{ atual()?.texto }}</div>
    }
    @if (medida()?.cortado() || aberta()) {
      <button type="button" [attr.aria-expanded]="aberta()" (click)="aberta.set(!aberta())">
        {{ aberta() ? "recolher" : "ver os " + atual()?.termos + " termos" }}
      </button>
    }
  `,
  styles: [`
    :host {
      display: block;
    }

    // o texto do combo, no tamanho do texto das outras colunas: maior, desceria a primeira linha
    mat-select {
      --mat-select-trigger-text-size: var(--mat-sys-body-medium-size);
      --mat-select-trigger-text-line-height: var(--mat-sys-body-medium-line-height);
    }

    .texto {
      font: var(--mat-sys-body-medium);
      font-family: monospace;
      // o combo e a opção escrevem numa linha só
      white-space: normal;
    }

    .opcao {
      margin: 8px 0;
    }

    .fechada {
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 3;
      overflow: hidden;
    }

    button {
      padding: 4px 0 0;
      border: none;
      background: none;
      color: var(--mat-sys-primary);
      font: var(--mat-sys-label-medium);
      cursor: pointer;

      &:hover {
        text-decoration: underline;
      }
    }
  `],
})
export class Formula {
  /** As fórmulas do campo, da melhor para a pior: ao menos uma. */
  readonly formulas = input.required<readonly FormulaEscrita[]>();
  /** A posição da fórmula escolhida. */
  readonly escolhida = model.required<number>();
  /** O nome do campo. */
  readonly campo = input.required<string>();

  protected readonly atual = computed(() => this.formulas()[this.escolhida()]);
  protected readonly aberta = signal(false);
  protected readonly medida = viewChild(Cortado);
}
