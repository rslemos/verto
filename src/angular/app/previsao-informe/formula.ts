import { Component } from "@angular/core";
import { input } from "@angular/core";
import { signal } from "@angular/core";
import { Cortado } from "../util/cortado";

/** A fórmula aprendida de um campo, em até 3 linhas; a que não cabe se abre inteira quando o usuário pede. */
@Component({
  imports: [Cortado],
  selector: "app-formula",
  template: `
    <div appCortado #medida="cortado" [class.fechada]="!aberta()">{{ texto() }}</div>
    @if (medida.cortado() || aberta()) {
      <button type="button" [attr.aria-expanded]="aberta()" (click)="aberta.set(!aberta())">
        {{ aberta() ? "recolher" : "ver os " + termos() + " termos" }}
      </button>
    }
  `,
  styles: [`
    :host {
      display: block;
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
  readonly texto = input.required<string>();
  /** Quantos termos a fórmula tem. */
  readonly termos = input.required<number>();

  protected readonly aberta = signal(false);
}
