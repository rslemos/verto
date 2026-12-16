import { Component } from "@angular/core";
import { ElementRef } from "@angular/core";
import { input } from "@angular/core";
import { model } from "@angular/core";
import { output } from "@angular/core";
import { signal } from "@angular/core";
import { viewChild } from "@angular/core";

@Component({
  selector: "app-drop-zone",
  host: {
    "role": "button",
    "tabindex": "0",
    "[class.dragging]": "dragging()",
    "[class.alternate]": "alternate()",
    "(click)": "activate($event)",
    "(keydown.enter)": "activate($event)",
    "(keydown.space)": "$event.preventDefault(); openPicker()",
    "(dragenter)": "onDragEnter($event)",
    "(dragleave)": "onDragLeave()",
    "(dragover)": "$event.preventDefault()",
    "(drop)": "onDrop($event)",
  },
  template: `
    <input #fileInput type="file" multiple hidden
      (click)="$event.stopPropagation()"
      (change)="onFileSelected()">

    <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
         stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
      <defs>
        <!-- cuts the document behind the mask, with a margin, so the strokes don't cross -->
        <mask id="mask-cutout">
          <rect width="24" height="24" fill="white" stroke="none"/>
          <path [attr.d]="maskPath" fill="black" stroke="black" stroke-width="4"/>
        </mask>
      </defs>
      <g [attr.mask]="alternate() ? 'url(#mask-cutout)' : null">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
        <polyline points="14 2 14 8 20 8"/>
        <line x1="8" y1="13" x2="16" y2="13"/>
        <line x1="8" y1="17" x2="13" y2="17"/>
      </g>
      @if (alternate()) {
        <path [attr.d]="maskPath"/>
        <ellipse cx="14.3" cy="19" rx="1.1" ry=".7" fill="currentColor" stroke="none"/>
        <ellipse cx="19.7" cy="19" rx="1.1" ry=".7" fill="currentColor" stroke="none"/>
      }
    </svg>

    <span class="primary-text">{{ dragging() ? "Despeje os arquivos aqui" : alternate() ? alternateLabel() : "Arraste arquivos aqui" }}</span>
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

    :host(.dragging) {
      --accent: color-mix(in srgb, var(--base), black 15%);

      border-color: var(--accent);
      background-color: color-mix(in srgb, var(--base) 14%, transparent);
    }

    /* o modo alternativo fica visível o tempo todo, não só no hover: é preciso saber em que modo se está antes de arrastar */
    :host(.alternate) {
      --base: var(--alternate-accent, var(--mat-sys-tertiary));

      border-color: var(--accent);
    }

    :host(:hover) .icon,
    :host(:focus-visible) .icon,
    :host(.dragging) .icon,
    :host(.alternate) .icon {
      color: var(--base);
      opacity: 1;
    }

    :host(:hover) .primary-text,
    :host(:focus-visible) .primary-text,
    :host(.dragging) .primary-text,
    :host(.alternate) .primary-text {
      color: var(--base);
    }

    /* visibility, e não display: o texto continua ocupando espaço e o ícone não se desloca */
    :host(.dragging) .secondary-text {
      visibility: hidden;
    }
  `],
})
export class DropZone {
  /** Alt+click (or Alt+Enter) toggles it; what it means is up to the parent. */
  readonly alternate = model(false);
  readonly alternateLabel = input("");
  readonly filesSelected = output<readonly File[]>();

  // the alternate icon is the same document wearing a (carnival) mask
  protected readonly maskPath =
    "M11.5 17c1.8-1.1 3.9-1.1 5.5.3c1.6-1.4 3.7-1.4 5.5-.3v2c0 1.9-1.6 3.3-3.4 3.3c-1 0-1.7-.7-2.1-1.5c-.4.8-1.1 1.5-2.1 1.5c-1.8 0-3.4-1.4-3.4-3.3z";
  private readonly fileInput = viewChild.required<ElementRef<HTMLInputElement>>("fileInput");

  protected readonly dragging = signal(false);
  // dragenter/dragleave also fire when crossing children (icon, texts)
  private dragCount = 0;

  protected openPicker(): void {
    this.fileInput().nativeElement.click();
  }

  // Modifiers don't reach a drop coming from another app under Wayland, so the alternate mode is armed beforehand.
  protected activate(e: Event): void {
    const alt = (e instanceof MouseEvent || e instanceof KeyboardEvent) && e.altKey;
    if (alt) this.alternate.update(on => !on);
    else this.openPicker();
  }

  protected onDragEnter(e: DragEvent): void {
    e.preventDefault();
    this.dragCount++;
    this.dragging.set(true);
  }

  protected onDragLeave(): void {
    this.dragCount--;
    this.dragging.set(this.dragCount > 0);
  }

  protected onDrop(e: DragEvent): void {
    e.preventDefault();
    this.dragCount = 0;
    this.dragging.set(false);
    this.emit(Array.from(e.dataTransfer?.files ?? []));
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
