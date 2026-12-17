import { Component } from "@angular/core";
import { input } from "@angular/core";

/**
 * O véu do arrasto: cobre a janela inteira, e um cartão no centro diz o que vai acontecer com os arquivos soltos.
 * O véu não recebe o mouse: o soltar vale na janela inteira.
 * Quem usa pode dar nome de transição (view-transition-name) às partes do cartão, pelas variáveis `--veu-cartao`,
 * `--veu-emblema`, `--veu-titulo` e `--veu-explicacao`.
 */
@Component({
  selector: "app-veu",
  template: `
    <div class="cartao" role="status">
      <svg class="emblema" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
        stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
        <polyline points="14 2 14 8 20 8"/>
        <line x1="12" y1="11" x2="12" y2="18"/>
        <polyline points="9 15 12 18 15 15"/>
      </svg>
      <span class="titulo">{{ titulo() }}</span>
      <span class="explicacao">{{ explicacao() }}</span>
    </div>
  `,
  styles: [`
    :host {
      position: fixed;
      inset: 0;
      z-index: 1000;
      display: flex;
      align-items: center;
      justify-content: center;
      background-color: color-mix(in srgb, var(--color-veu) 22%, transparent);
      backdrop-filter: blur(6px);
      pointer-events: none;
      // parado em cima, o véu vai ficando opaco: o que está atrás some, e sobra só o cartão
      animation: aparece .35s ease-out, opaco 2.5s ease-in-out 1.4s forwards;
    }

    @keyframes aparece {
      from {
        background-color: transparent;
        backdrop-filter: blur(0);
      }
    }

    @keyframes opaco {
      to {
        background-color: color-mix(in srgb, var(--color-veu) 18%, white 79%);
      }
    }

    .cartao {
      view-transition-name: var(--veu-cartao, none);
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
      view-transition-name: var(--veu-emblema, none);
      width: 48px;
      height: 48px;
      padding: 20px;
      border-radius: 50%;
      color: var(--color-veu);
      background: color-mix(in srgb, var(--color-veu) 10%, white);
    }

    .titulo {
      view-transition-name: var(--veu-titulo, none);
      font: var(--mat-sys-headline-small);
      font-weight: 700;
      color: var(--color-text);
    }

    .explicacao {
      view-transition-name: var(--veu-explicacao, none);
      font: var(--mat-sys-body-large);
      color: var(--color-text-secondary);
    }

    @media (prefers-reduced-motion: reduce) {
      :host {
        animation: none;
      }
    }
  `],
})
export class Veu {
  readonly titulo = input.required<string>();
  readonly explicacao = input.required<string>();
}
