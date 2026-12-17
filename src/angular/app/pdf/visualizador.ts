import { afterNextRender } from "@angular/core";
import { afterRenderEffect } from "@angular/core";
import { Component } from "@angular/core";
import { computed } from "@angular/core";
import { DestroyRef } from "@angular/core";
import { effect } from "@angular/core";
import { ElementRef } from "@angular/core";
import { inject } from "@angular/core";
import { input } from "@angular/core";
import { model } from "@angular/core";
import { signal } from "@angular/core";
import { viewChild } from "@angular/core";
import { MatButton } from "@angular/material/button";
import { MatIconButton } from "@angular/material/button";
import type { PDFDocumentProxy } from "pdfjs-dist";
import type { PDFPageView } from "pdfjs-dist/web/pdf_viewer.mjs";
import type { PDFViewer } from "pdfjs-dist/web/pdf_viewer.mjs";
import { Largura } from "../util/largura";
import type { Pdf } from "./pdf";
import type { Texto } from "./pdf";

/** O PDF desenhado página a página, com o texto selecionável, e uma barra para a escala. */
@Component({
  selector: "app-visualizador-pdf",
  host: { "role": "region", "aria-label": "Documento" },
  imports: [Largura, MatButton, MatIconButton],
  template: `
    <div class="barra" role="toolbar" aria-label="PDF">
      <button matIconButton type="button" aria-label="Diminuir" (click)="viewer()?.decreaseScale()">−</button>
      <span class="escala">{{ porcentagem() }}%</span>
      <button matIconButton type="button" aria-label="Aumentar" (click)="viewer()?.increaseScale()">+</button>
      <button matButton type="button" class="ajuste" (click)="ajusta('page-width')">Ajustar à largura</button>
      <button matButton type="button" class="ajuste" (click)="ajusta('page-fit')">Ajustar à página</button>
      <span class="pagina">
        <button matIconButton type="button" aria-label="Página anterior" [disabled]="pagina() <= 1"
          (click)="viewer()?.previousPage()">‹</button>
        <span>Página</span>
        <input #campo type="number" aria-label="Página" min="1" [max]="paginas()" [value]="pagina()"
          (change)="vaiPara(campo.valueAsNumber)">
        <span>de {{ paginas() }}</span>
        <button matIconButton type="button" aria-label="Próxima página" [disabled]="pagina() >= paginas()"
          (click)="viewer()?.nextPage()">›</button>
      </span>
    </div>
    <div class="area">
      <div #container class="container" appLargura (wheel)="roda($event)" (mousemove)="move($event)"
        (mouseleave)="apontado.set(undefined)">
        <div class="pdfViewer"></div>
        @if (destaque(); as d) {
          <mark #marca [style.left.px]="d.left" [style.top.px]="d.top" [style.width.px]="d.width" [style.height.px]="d.height">
          </mark>
        }
      </div>
    </div>
  `,
  styles: [`
    // na confirmação, ocupa a área "pdf" do grid: a coluna da esquerda, de cima a baixo
    :host {
      grid-area: pdf;
      display: flex;
      flex-direction: column;
      min-width: 0;
      min-height: 0;
      background-color: var(--color-bg);
      border-right: 1px solid var(--color-border);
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

    // sem espaço, o rótulo encolhe com "…" à esquerda: "…à largura";
    // o display block deixa o text-overflow agir (o matButton é inline-flex)
    .ajuste {
      display: block;
      min-width: 0;
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
      direction: rtl;
    }

    .pagina {
      display: flex;
      align-items: center;
      gap: 4px;
      margin-left: auto;
      color: var(--color-text-secondary);
      font-variant-numeric: tabular-nums;
    }

    .pagina input {
      width: 5ch;
      font: inherit;
      text-align: center;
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

    mark {
      position: absolute;
      pointer-events: none;
      background-color: rgb(255 200 0 / .35);
      outline: 2px solid rgb(230 160 0);
      border-radius: 2px;
    }
  `],
})
export class VisualizadorPdf {
  readonly pdf = input.required<Pdf>();
  /** Os trechos que o mouse aponta ao passar sobre eles. */
  readonly regioes = input<readonly Texto[]>([]);
  /** O trecho destacado: apontado aqui pelo mouse, ou de fora. */
  readonly apontado = model<Texto>();

  /** 1 é 100%. */
  protected readonly escala = signal(1);
  protected readonly porcentagem = computed(() => Math.round(this.escala() * 100));
  protected readonly pagina = signal(1);
  protected readonly paginas = signal(0);
  protected readonly viewer = signal<PDFViewer | undefined>(undefined);
  private documentoPdfjs: ((pdf: Pdf) => PDFDocumentProxy) | undefined;
  /** A escala e a rolagem do PDF anterior, para o PDF novo abrir onde o usuário estava. */
  private vista: { readonly escala: string; readonly topo: number; readonly esquerda: number } | undefined;

  private readonly container = viewChild.required<ElementRef<HTMLDivElement>>("container");
  private readonly espaco = viewChild.required(Largura);
  private readonly marca = viewChild<ElementRef<HTMLElement>>("marca");

  /** Onde fica o destaque do trecho apontado, em pixels a partir do canto do container. */
  protected readonly destaque = computed(() => {
    const texto = this.apontado();
    const viewer = this.viewer();
    // as páginas mudam de lugar e de tamanho com a escala
    this.escala();
    if (!texto || !viewer) return undefined;
    // os tipos do pdfjs declaram o getPageView sem tipo
    const pagina: PDFPageView | undefined = viewer.getPageView(texto.pagina - 1);
    if (!pagina) return undefined;
    // o viewport já leva a escala e a conversão de pontos para pixels de CSS
    const { scale } = pagina.viewport;
    const { div } = pagina;
    return {
      left: div.offsetLeft + div.clientLeft + texto.x * scale,
      top: div.offsetTop + div.clientTop + texto.y * scale,
      width: texto.largura * scale,
      height: texto.altura * scale,
    };
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    const desligado = new AbortController();
    destroyRef.onDestroy(() => {
      desligado.abort();
      this.viewer()?.setDocument(null);
    });
    afterNextRender(() => this.cria(desligado.signal));
    // o trecho apontado vem à vista: o usuário não precisa procurá-lo no PDF. O destaque entra no effect porque, de
    // um trecho direto a outro, o <mark> é o mesmo elemento: só o lugar dele muda
    afterRenderEffect(() => {
      this.destaque();
      this.marca()?.nativeElement.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
    effect(() => {
      const viewer = this.viewer();
      if (!viewer || !this.documentoPdfjs) return;
      const documento = this.documentoPdfjs(this.pdf());
      // o PDF que muda com o usuário olhando, como uma prévia, continua na mesma vista
      const { scrollTop, scrollLeft } = this.container().nativeElement;
      if (viewer.pdfDocument) this.vista = { escala: viewer.currentScaleValue, topo: scrollTop, esquerda: scrollLeft };
      viewer.setDocument(documento);
      this.pagina.set(1);
      this.paginas.set(documento.numPages);
    });
    this.acompanhaALargura();
  }

  /**
   * Mantém o PDF proporcional ao espaço quando o container muda de largura (o usuário maximiza a janela, por exemplo).
   * Ajustado à largura, o PDF volta a ocupar a largura toda. Com zoom do usuário, a escala muda na mesma proporção da
   * largura.
   */
  private acompanhaALargura(): void {
    let anterior: number | undefined;
    effect(() => {
      const largura = this.espaco().largura();
      const viewer = this.viewer();
      if (largura === undefined || !viewer) return;
      if (anterior !== undefined && anterior !== largura) {
        if (Number.isNaN(Number(viewer.currentScaleValue))) viewer.currentScaleValue = viewer.currentScaleValue;
        else viewer.currentScale = viewer.currentScale * largura / anterior;
      }
      anterior = largura;
    });
  }

  /** Ctrl+roda: zoom no ponto do mouse, como nos leitores de PDF. Sem Ctrl, a roda só rola o PDF. */
  protected roda(evento: WheelEvent): void {
    const viewer = this.viewer();
    if (!evento.ctrlKey || !viewer) return;
    // sem isso, o Ctrl+roda também mudaria o zoom da janela inteira
    evento.preventDefault();
    viewer.updateScale({ steps: evento.deltaY < 0 ? 1 : -1, origin: [evento.clientX, evento.clientY] });
  }

  protected move(evento: MouseEvent): void {
    this.apontado.set(this.regiaoSob(evento));
  }

  /** A região sob o mouse: o ponto vai dos pixels da tela para os pontos da página, as medidas do `Texto`. */
  private regiaoSob(evento: MouseEvent): Texto | undefined {
    const viewer = this.viewer();
    if (!viewer || !(evento.target instanceof Element)) return undefined;
    // a página do pdfjs: a div com a classe page, que guarda o número dela
    const div = evento.target.closest<HTMLElement>(".page");
    const numero = Number(div?.dataset["pageNumber"]);
    // os tipos do pdfjs declaram o getPageView sem tipo
    const pagina: PDFPageView | undefined = viewer.getPageView(numero - 1);
    if (!div || !pagina) return undefined;
    const caixa = div.getBoundingClientRect();
    const { scale } = pagina.viewport;
    const x = (evento.clientX - caixa.left - div.clientLeft) / scale;
    const y = (evento.clientY - caixa.top - div.clientTop) / scale;
    return this.regioes().find(t =>
      t.pagina === numero && t.x <= x && x <= t.x + t.largura && t.y <= y && y <= t.y + t.altura);
  }

  protected vaiPara(pagina: number): void {
    const viewer = this.viewer();
    if (viewer) viewer.currentPageNumber = pagina;
  }

  /** Largura: a página ocupa a largura toda. Página: a página inteira cabe à vista. */
  protected ajusta(modo: "page-width" | "page-fit"): void {
    const viewer = this.viewer();
    if (viewer) viewer.currentScaleValue = modo;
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
    eventBus.on("pagesinit", () => {
      viewer.currentScaleValue = this.vista?.escala ?? "page-width";
      if (!this.vista) return;
      this.container().nativeElement.scrollTo(this.vista.esquerda, this.vista.topo);
      this.vista = undefined;
    });
    eventBus.on("scalechanging", ({ scale }: { scale: number }) => this.escala.set(scale));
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
