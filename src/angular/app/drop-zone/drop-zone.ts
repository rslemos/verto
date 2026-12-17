import { Component } from "@angular/core";
import { ElementRef } from "@angular/core";
import { output } from "@angular/core";
import { viewChild } from "@angular/core";

@Component({
  selector: "app-drop-zone",
  host: {
    "role": "button",
    "tabindex": "0",
    "(click)": "openPicker()",
    "(keydown.enter)": "openPicker()",
    "(keydown.space)": "$event.preventDefault(); openPicker()",
  },
  template: `
    <input #fileInput type="file" multiple hidden
      (click)="$event.stopPropagation()"
      (change)="onFileSelected()">

    <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
         stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
      <polyline points="14 2 14 8 20 8"/>
      <line x1="8" y1="13" x2="16" y2="13"/>
      <line x1="8" y1="17" x2="13" y2="17"/>
    </svg>

    <span class="primary-text">Arraste arquivos aqui</span>
    <span class="secondary-text">ou clique para selecionar</span>
  `,
  styles: [`
    :host {
      --thickness: 12px;
      --base: var(--mat-sys-primary);
      --accent: var(--base);

      position: fixed;
      inset: var(--thickness);
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 8px;
      border: var(--thickness) solid var(--color-border);
      border-radius: calc(var(--thickness) * 2.5);
      cursor: pointer;
      outline: none;
      transition: border-color .15s, background-color .15s;
    }

    .icon {
      width: 18vmin;
      height: 18vmin;
      margin-bottom: 12px;
      color: var(--color-text-muted);
      opacity: .4;
      transition: color .15s, opacity .15s;
    }

    .primary-text {
      font: var(--mat-sys-title-medium);
      color: var(--color-text-secondary);
    }

    .secondary-text {
      font: var(--mat-sys-body-medium);
      color: var(--color-text-muted);
    }

    :host(:hover),
    :host(:focus-visible) {
      border-color: var(--accent);
      background-color: color-mix(in srgb, var(--accent) 6%, transparent);
    }

    :host(:hover) .icon,
    :host(:focus-visible) .icon {
      color: var(--base);
      opacity: 1;
    }

    :host(:hover) .primary-text,
    :host(:focus-visible) .primary-text {
      color: var(--base);
    }
  `],
})
export class DropZone {
  readonly filesSelected = output<readonly File[]>();

  private readonly fileInput = viewChild.required<ElementRef<HTMLInputElement>>("fileInput");

  protected openPicker(): void {
    this.fileInput().nativeElement.click();
  }

  protected onFileSelected(): void {
    const input = this.fileInput().nativeElement;
    const files = Array.from(input.files ?? []);
    // reset so that picking the same file again still fires change
    input.value = "";
    this.emit(files);
  }

  private emit(files: readonly File[]): void {
    if (files.length > 0) this.filesSelected.emit(files);
  }
}
