import { CdkConnectedOverlay } from "@angular/cdk/overlay";
import { CdkOverlayOrigin } from "@angular/cdk/overlay";
import type { ConnectedPosition } from "@angular/cdk/overlay";
import { Component } from "@angular/core";
import { computed } from "@angular/core";
import { input } from "@angular/core";
import { model } from "@angular/core";
import { signal } from "@angular/core";
import { NOMES_DOS_PAPEIS } from "./entrada";
import type { Papel } from "./predicao";

// a altura de cada papel na lista: a lista sobe o bastante para o papel atual ficar em cima do botão
const ALTURA = 32;

/**
 * O papel de um ano num espaço estreito: só o papel atual, com a cara do seletor da entrada. O clique abre os papéis
 * que o ano aceita, um em cima do outro, na ordem da entrada, com o atual no lugar do botão: a lista abre para cima,
 * para baixo, ou para os dois lados.
 */
@Component({
  selector: "app-seletor-de-papel",
  imports: [CdkConnectedOverlay, CdkOverlayOrigin],
  template: `
    <button type="button" class="papel" [class]="papel()" cdkOverlayOrigin #origem="cdkOverlayOrigin"
      [attr.aria-label]="rotulo()" aria-haspopup="menu" [attr.aria-expanded]="aberto()" (click)="aberto.set(!aberto())">
      {{ nomes[papel()] }}
    </button>
    <ng-template cdkConnectedOverlay [cdkConnectedOverlayOrigin]="origem" [cdkConnectedOverlayOpen]="aberto()"
      [cdkConnectedOverlayPositions]="posicoes()" (overlayOutsideClick)="aberto.set(false)"
      (detach)="aberto.set(false)" (overlayKeydown)="tecla($event)">
      <div class="papeis" role="menu" [attr.aria-label]="rotulo()">
        @for (p of opcoes(); track p) {
          <button type="button" role="menuitemradio" class="papel" [class]="p" [class.escolhido]="p === papel()"
            [attr.aria-checked]="p === papel()" (click)="escolhe(p)">{{ nomes[p] }}</button>
        }
      </div>
    </ng-template>
  `,
  styles: [`
    .papel {
      display: block;
      width: 96px;
      /* a mesma ALTURA do código */
      height: 32px;
      padding: 0;
      border: 1px solid var(--color-border);
      border-radius: 6px;
      background: var(--color-surface);
      color: var(--color-text);
      font: var(--mat-sys-label-large);
      cursor: pointer;
    }

    /* o botão é o papel atual: sempre com a cor do papel, como o rádio escolhido da entrada */
    :host > .papel,
    .escolhido {
      border-color: transparent;
      color: white;

      &.ignorar {
        background: #5e5c64;
      }

      &.predizer {
        background: #c64600;
      }

      &.explicar {
        background: #1c5fb4;
      }
    }

    .papeis {
      display: flex;
      flex-direction: column;
      border-radius: 6px;
      box-shadow: var(--mat-sys-level2);

      .papel {
        border-radius: 0;

        & + .papel {
          border-top: none;
        }

        &:first-child {
          border-radius: 6px 6px 0 0;
        }

        &:last-child {
          border-radius: 0 0 6px 6px;
        }

        &:not(.escolhido):hover {
          background: var(--color-surface-header);
        }
      }
    }
  `],
})
export class SeletorDePapel {
  readonly ano = input.required<number>();
  /** Os papéis que o ano aceita, na ordem da entrada. */
  readonly opcoes = input.required<readonly Papel[]>();
  readonly papel = model.required<Papel>();

  protected readonly nomes = NOMES_DOS_PAPEIS;
  protected readonly aberto = signal(false);
  protected readonly rotulo = computed(() => `Papel de ${this.ano()}`);
  protected readonly posicoes = computed((): ConnectedPosition[] => [{
    originX: "start", originY: "top", overlayX: "start", overlayY: "top",
    offsetY: -Math.max(0, this.opcoes().indexOf(this.papel())) * ALTURA,
  }]);

  protected escolhe(papel: Papel): void {
    this.aberto.set(false);
    this.papel.set(papel);
  }

  protected tecla(evento: KeyboardEvent): void {
    if (evento.key === "Escape") this.aberto.set(false);
  }
}
