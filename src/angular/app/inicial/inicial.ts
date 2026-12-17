import { Component } from "@angular/core";
import { inject } from "@angular/core";
import { viewChild } from "@angular/core";
import { DropZone } from "../drop-zone/drop-zone";
import { Entrega } from "../importacao/entrega";
import { Arrasto } from "../util/arrasto";

@Component({
  imports: [Arrasto, DropZone],
  selector: "app-inicial",
  template: `
    <ng-container appArrasto (soltou)="importa($event)"/>
    <app-drop-zone (filesSelected)="importa($event)"/>
    @if (arrasto().arrastando()) {
      <div class="veu">
        <div class="cartao" role="status">
          <svg class="emblema" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
            stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
            <polyline points="14 2 14 8 20 8"/>
            <line x1="12" y1="11" x2="12" y2="18"/>
            <polyline points="9 15 12 18 15 15"/>
          </svg>
          <span class="titulo">Importar…</span>
          <span class="explicacao">Solte para importar</span>
        </div>
      </div>
    }
  `,
  styles: [`
    // o soltar vale na janela inteira: o véu cobre tudo, e não recebe o mouse
    .veu {
      position: fixed;
      inset: 0;
      z-index: 1000;
      display: flex;
      align-items: center;
      justify-content: center;
      background-color: color-mix(in srgb, var(--color-veu) 22%, transparent);
      backdrop-filter: blur(6px);
      pointer-events: none;
      animation: aparece .35s ease-out;
    }

    @keyframes aparece {
      from {
        background-color: transparent;
        backdrop-filter: blur(0);
      }
    }

    .cartao {
      width: 460px;
      height: 276px;
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 12px;
      background: var(--color-surface);
      border-radius: 20px;
      box-shadow: 0 12px 40px rgb(0 0 0 / .18);
    }

    .emblema {
      width: 48px;
      height: 48px;
      padding: 20px;
      border-radius: 50%;
      color: var(--color-veu);
      background: color-mix(in srgb, var(--color-veu) 10%, white);
    }

    .titulo {
      font: var(--mat-sys-headline-small);
      font-weight: 700;
      color: var(--color-text);
    }

    .explicacao {
      font: var(--mat-sys-body-large);
      color: var(--color-text-secondary);
    }

    @media (prefers-reduced-motion: reduce) {
      .veu {
        animation: none;
      }
    }
  `],
})
export class Inicial {
  private readonly entrega = inject(Entrega);
  protected readonly arrasto = viewChild.required(Arrasto);

  protected async importa(arquivos: readonly File[]): Promise<void> {
    await this.entrega.entrega(arquivos);
  }
}
