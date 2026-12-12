import { afterNextRender } from "@angular/core";
import { afterRenderEffect } from "@angular/core";
import { Component } from "@angular/core";
import { computed } from "@angular/core";
import { DestroyRef } from "@angular/core";
import { effect } from "@angular/core";
import { ElementRef } from "@angular/core";
import { inject } from "@angular/core";
import { input } from "@angular/core";
import { signal } from "@angular/core";
import { viewChild } from "@angular/core";
import { MatButton } from "@angular/material/button";
import { MatIconButton } from "@angular/material/button";
import type { PDFDocumentProxy } from "pdfjs-dist";
import type { PDFPageView } from "pdfjs-dist/web/pdf_viewer.mjs";
import type { PDFViewer } from "pdfjs-dist/web/pdf_viewer.mjs";
import type { Pdf } from "./pdf";
import type { Texto } from "./pdf";

/** O PDF desenhado página a página, com o texto selecionável, e uma barra para a escala. */
@Component({
  selector: "app-visualizador-pdf",
  imports: [MatButton, MatIconButton],
  template: `
    <div class="barra" role="toolbar" aria-label="PDF">
      <button matIconButton type="button" aria-label="Diminuir" (click)="viewer()?.decreaseScale()">−</button>
      <span class="escala">{{ escala() }}%</span>
      <button matIconButton type="button" aria-label="Aumentar" (click)="viewer()?.increaseScale()">+</button>
      <button matButton type="button" (click)="ajustaALargura()">Ajustar à largura</button>
      <span class="pagina">Página {{ pagina() }} de {{ paginas() }}</span>
    </div>
    <div class="area">
      <div #container class="container">
        <div class="pdfViewer"></div>
        @for (r of retangulos(); track $index) {
          <div class="destaque" [style.left.px]="r.left" [style.top.px]="r.top"
            [style.width.px]="r.width" [style.height.px]="r.height"></div>
        }
      </div>
    </div>
  `,
  styles: [`
    :host {
      display: flex;
      flex-direction: column;
      min-height: 0;
      background-color: var(--color-bg);
    }

    .barra {
      display: flex;
      align-items: center;
      gap: 4px;
      padding: 4px 12px;
      background-color: var(--color-surface-header);
      border-bottom: 1px solid var(--color-border);
      font: var(--mat-sys-body-medium);
    }

    .escala {
      min-width: 5ch;
      text-align: center;
      font-variant-numeric: tabular-nums;
    }

    .pagina {
      margin-left: auto;
      color: var(--color-text-secondary);
      font-variant-numeric: tabular-nums;
    }

    .area {
      position: relative;
      flex: 1;
      min-height: 0;
    }

    // o PDFViewer exige o container posicionado em absoluto
    .container {
      position: absolute;
      inset: 0;
      overflow: auto;
    }

    .destaque {
      position: absolute;
      z-index: 10;
      pointer-events: none;
      background-color: rgb(255 200 0 / .35);
      outline: 2px solid rgb(230 160 0);
      border-radius: 2px;
    }
  `],
})
export class VisualizadorPdf {
  readonly pdf = input.required<Pdf>();
  /** As regiões a destacar, nas medidas do `Texto`. */
  readonly destaques = input<readonly Texto[]>([]);

  protected readonly escala = signal(100);
  protected readonly pagina = signal(1);
  protected readonly paginas = signal(0);
  protected readonly viewer = signal<PDFViewer | undefined>(undefined);
  private documentoPdfjs: ((pdf: Pdf) => PDFDocumentProxy) | undefined;

  private readonly container = viewChild.required<ElementRef<HTMLDivElement>>("container");

  // as páginas mudam de lugar e tamanho com a escala: a escala entra só para recalcular
  protected readonly retangulos = computed(() => {
    const viewer = this.viewer();
    this.escala();
    if (!viewer) return [];
    return this.destaques().flatMap(t => {
      // o pdfjs declara o getPageView sem tipos
      const pagina: PDFPageView | undefined = viewer.getPageView(t.pagina - 1);
      if (!pagina) return [];
      const div = pagina.div;
      // o viewport já leva a escala e a conversão de pontos para pixels de CSS
      const escala = pagina.viewport.scale;
      const borda = div.clientLeft;
      return [{
        left: div.offsetLeft + borda + t.x * escala,
        top: div.offsetTop + borda + t.y * escala,
        width: t.largura * escala,
        height: t.altura * escala,
      }];
    });
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    const desligado = new AbortController();
    destroyRef.onDestroy(() => {
      desligado.abort();
      this.viewer()?.setDocument(null);
    });
    afterNextRender(() => this.cria(desligado.signal));
    afterRenderEffect(() => {
      if (this.retangulos().length === 0) return;
      this.container().nativeElement.querySelector(".destaque")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
    effect(() => {
      const viewer = this.viewer();
      if (!viewer || !this.documentoPdfjs) return;
      const documento = this.documentoPdfjs(this.pdf());
      viewer.setDocument(documento);
      this.pagina.set(1);
      this.paginas.set(documento.numPages);
    });
  }

  protected ajustaALargura(): void {
    const viewer = this.viewer();
    if (viewer) viewer.currentScaleValue = "page-width";
  }

  private async cria(desligado: AbortSignal): Promise<void> {
    carregaEstilo();
    // sob demanda: o viewer do pdfjs é pesado, e só quem mostra um PDF precisa dele
    const [{ EventBus, PDFViewer }, { documentoPdfjs }] = await Promise.all([
      import("pdfjs-dist/web/pdf_viewer.mjs"),
      import("./pdf"),
    ]);
    if (desligado.aborted) return;
    const eventBus = new EventBus();
    // o abortSignal solta o que o viewer observa no container; os tipos do pdfjs ainda não o declaram
    const opcoes = { container: this.container().nativeElement, eventBus, abortSignal: desligado };
    const viewer = new PDFViewer(opcoes);
    eventBus.on("pagesinit", () => viewer.currentScaleValue = "page-width");
    eventBus.on("scalechanging", ({ scale }: { scale: number }) => this.escala.set(Math.round(scale * 100)));
    eventBus.on("pagechanging", ({ pageNumber }: { pageNumber: number }) => this.pagina.set(pageNumber));
    this.documentoPdfjs = documentoPdfjs;
    this.viewer.set(viewer);
  }
}

/** O CSS do viewer, que o build deixa num arquivo à parte (angular.json): são 170 kB que só quem mostra um PDF usa. */
function carregaEstilo(): void {
  if (document.querySelector("link[data-pdf-viewer]")) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = "pdf-viewer.css";
  link.dataset["pdfViewer"] = "";
  document.head.append(link);
}
