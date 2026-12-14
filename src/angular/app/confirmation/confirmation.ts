import { Component } from "@angular/core";
import { computed } from "@angular/core";
import { input } from "@angular/core";
import { output } from "@angular/core";
import { MatButton } from "@angular/material/button";
import { MatChip } from "@angular/material/chips";
import { MatChipSet } from "@angular/material/chips";
import type { Badge } from "../estencil/estencil";
import { formatSize } from "./format-size";

@Component({
  selector: "app-confirmation",
  imports: [MatButton, MatChip, MatChipSet],
  template: `
    <header>
      <div class="metadata">
        <div class="name" [title]="file().name">{{ file().name }}</div>
        <div class="details">
          <span>{{ size() }}</span>
          <span>{{ file().type || "tipo desconhecido" }}</span>
        </div>
      </div>
      <mat-chip-set>
        <mat-chip>
          @if (icone(); as i) {
            <img class="icone" [src]="i.icone" [alt]="i.alt"/>
          }
          {{ badge().texto }}
        </mat-chip>
      </mat-chip-set>
    </header>

    <main>
      <ng-content/>
    </main>

    <footer>
      <button matButton type="button" (click)="cancelled.emit()">Cancelar</button>
      <button matButton="filled" type="button" (click)="confirmed.emit()">Confirmar</button>
    </footer>
  `,
  styles: [`
    :host {
      position: fixed;
      inset: 16px;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      background-color: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: 12px;
      box-shadow: 0 2px 8px rgb(0 0 0 / .08);
    }

    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      padding: 14px 20px;
      background-color: var(--color-surface-header);
      border-bottom: 1px solid var(--color-border);
    }

    .name {
      max-width: 60ch;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font: var(--mat-sys-title-medium);
      font-weight: 600;
    }

    .details {
      display: flex;
      gap: 16px;
      font: var(--mat-sys-body-medium);
      color: var(--color-text-secondary);
    }

    // o main não tem caixa: o que o form põe nele vira item do grid
    // o form projetado no main cuida da própria rolagem (Conteudo)
    main {
      flex: 1;
      min-height: 0;
      display: flex;
    }

    .metadata {
      min-width: 0;
    }

    .icone {
      height: 18px;
      margin-right: 8px;
      vertical-align: middle;
    }

    footer {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      padding: 12px 20px;
      border-top: 1px solid var(--color-border);
    }
  `],
})
export class Confirmation {
  readonly file = input.required<File>();
  readonly badge = input.required<Badge>();
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  protected readonly size = computed(() => formatSize(this.file().size));
  protected readonly icone = computed(() => {
    const badge = this.badge();
    return "icone" in badge ? badge : undefined;
  });
}
