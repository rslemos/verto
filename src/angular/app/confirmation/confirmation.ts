import { Component } from "@angular/core";
import { computed } from "@angular/core";
import { input } from "@angular/core";
import { output } from "@angular/core";
import { MatButton } from "@angular/material/button";
import { MatChip } from "@angular/material/chips";
import { MatChipSet } from "@angular/material/chips";

const UNITS = ["B", "KB", "MB", "GB"] as const;
const sizeFormat = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

function formatSize(bytes: number): string {
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${sizeFormat.format(value)} ${UNITS[unit]}`;
}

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
        <mat-chip><span class="dot"></span>{{ badge() }}</mat-chip>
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

    main {
      flex: 1;
      min-height: 0;
      display: flex;
      flex-direction: column;
      padding: 20px;
      overflow: auto;
    }

    .metadata {
      min-width: 0;
    }

    .dot {
      display: inline-block;
      width: 8px;
      height: 8px;
      margin-right: 6px;
      border-radius: 50%;
      background-color: var(--color-text-muted);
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
  readonly badge = input.required<string>();
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  protected readonly size = computed(() => formatSize(this.file().size));
}
