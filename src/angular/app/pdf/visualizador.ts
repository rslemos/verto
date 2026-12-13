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
import { output } from "@angular/core";
import { signal } from "@angular/core";
import { viewChild } from "@angular/core";
import { MatButton } from "@angular/material/button";
import { MatIconButton } from "@angular/material/button";
import type { PDFDocumentProxy } from "pdfjs-dist";
import type { PDFPageView } from "pdfjs-dist/web/pdf_viewer.mjs";
import type { PDFViewer } from "pdfjs-dist/web/pdf_viewer.mjs";
import type { Pdf } from "./pdf";
import type { Texto } from "./pdf";

/** Um retângulo de uma página, nas medidas do `Texto`: pontos, y do topo. */
export type Retangulo = Pick<Texto, "pagina" | "x" | "y" | "largura" | "altura">;

/** Uma região do PDF que reage ao mouse, identificada por quem a deu. */
export interface Regiao<K> {
  readonly chave: K;
  readonly local: Retangulo;
}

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
      <div #container class="container" [class.desenhando]="desenha()" (pointerdown)="comecaDesenho($event)"
        (pointermove)="continuaDesenho($event)" (pointerup)="terminaDesenho($event)">
        <div class="pdfViewer"></div>
        @for (r of retangulos(); track $index) {
          <div class="regiao" [class.apontada]="r.chave === apontada()"
            [style.left.px]="r.left" [style.top.px]="r.top" [style.width.px]="r.width" [style.height.px]="r.height"
            (mouseenter)="apontada.set(r.chave)" (mouseleave)="apontada.set(undefined)"
            (click)="clicada.emit(r.chave)"></div>
        }
        @if (rascunho(); as r) {
          <div class="rascunho" [style.left.px]="r.left" [style.top.px]="r.top"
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

    .regiao, .rascunho {
      position: absolute;
      z-index: 10;
      border-radius: 2px;
    }

    .regiao {
      outline: 1px dashed var(--regiao-cor, rgb(230 160 0 / .5));
    }

    .regiao.apontada {
      background-color: var(--regiao-fundo, rgb(255 200 0 / .35));
      outline: 2px solid var(--regiao-cor, rgb(230 160 0));
    }

    .desenhando {
      cursor: crosshair;
    }

    // desenhando, as regiões não roubam o arraste
    .desenhando .regiao {
      pointer-events: none;
    }

    .rascunho {
      pointer-events: none;
      outline: 2px dashed var(--regiao-cor, rgb(230 160 0));
    }
  `],
})
export class VisualizadorPdf<K> {
  readonly pdf = input.required<Pdf>();
  readonly regioes = input<readonly Regiao<K>[]>([]);
  /** A região sob o mouse, aqui ou em quem a deu: destacada e trazida à vista. */
  readonly apontada = model<K | undefined>(undefined);
  readonly clicada = output<K>();
  /** Arrastar sobre a página desenha um retângulo. */
  readonly desenha = input(false);
  readonly desenhada = output<Retangulo>();

  /** Muda quando as páginas mudam de lugar: as regiões são recalculadas. */
  private readonly leiaute = signal(0);
  protected readonly rascunho = signal<{ left: number; top: number; width: number; height: number } | undefined>(undefined);
  private inicioDoDesenho: { pagina: number; x: number; y: number } | undefined;
  /** A escala e a rolagem a manter quando o PDF muda (a ofuscação o refaz a cada mudança). */
  private mantem: { escala: string; topo: number; esquerda: number } | undefined;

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
    this.leiaute();
    if (!viewer) return [];
    return this.regioes().flatMap(({ chave, local }) => {
      const tela = this.naTela(viewer, local);
      return tela ? [{ chave, ...tela }] : [];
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
      if (this.apontada() === undefined) return;
      this.container().nativeElement.querySelector(".regiao.apontada")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
    effect(() => {
      const viewer = this.viewer();
      if (!viewer || !this.documentoPdfjs) return;
      const documento = this.documentoPdfjs(this.pdf());
      if (viewer.pdfDocument) {
        const { scrollTop, scrollLeft } = this.container().nativeElement;
        this.mantem = { escala: viewer.currentScaleValue, topo: scrollTop, esquerda: scrollLeft };
      }
      viewer.setDocument(documento);
      this.pagina.set(1);
      this.paginas.set(documento.numPages);
    });
  }

  protected comecaDesenho(evento: PointerEvent): void {
    if (!this.desenha() || evento.button !== 0) return;
    const ponto = this.noPdf(evento);
    if (!ponto) return;
    evento.preventDefault();
    this.container().nativeElement.setPointerCapture(evento.pointerId);
    this.inicioDoDesenho = ponto;
  }

  protected continuaDesenho(evento: PointerEvent): void {
    const retangulo = this.retanguloDoDesenho(evento);
    const viewer = this.viewer();
    this.rascunho.set(retangulo && viewer ? this.naTela(viewer, retangulo) : undefined);
  }

  protected terminaDesenho(evento: PointerEvent): void {
    const retangulo = this.retanguloDoDesenho(evento);
    this.inicioDoDesenho = undefined;
    this.rascunho.set(undefined);
    if (retangulo && retangulo.largura > 2 && retangulo.altura > 2) this.desenhada.emit(retangulo);
  }

  private retanguloDoDesenho(evento: PointerEvent): Retangulo | undefined {
    const inicio = this.inicioDoDesenho;
    if (!inicio) return undefined;
    const fim = this.noPdf(evento, inicio.pagina);
    if (!fim) return undefined;
    return {
      pagina: inicio.pagina,
      x: Math.min(inicio.x, fim.x),
      y: Math.min(inicio.y, fim.y),
      largura: Math.abs(fim.x - inicio.x),
      altura: Math.abs(fim.y - inicio.y),
    };
  }

  /** O ponto do mouse em pontos da página sob ele (ou da página dada), y do topo. */
  private noPdf(evento: PointerEvent, naPagina?: number): { pagina: number; x: number; y: number } | undefined {
    const viewer = this.viewer();
    if (!viewer) return undefined;
    for (let i = 0; i < viewer.pagesCount; i++) {
      // o pdfjs declara o getPageView sem tipos
      const pagina: PDFPageView | undefined = viewer.getPageView(i);
      if (!pagina || naPagina !== undefined && naPagina !== i + 1) continue;
      const caixa = pagina.div.getBoundingClientRect();
      const borda = pagina.div.clientLeft;
      const escala = pagina.viewport.scale;
      const x = (evento.clientX - caixa.left - borda) / escala;
      const y = (evento.clientY - caixa.top - borda) / escala;
      const dentro = evento.clientY >= caixa.top && evento.clientY <= caixa.bottom;
      if (naPagina !== undefined || dentro) return { pagina: i + 1, x, y };
    }
    return undefined;
  }

  /** Onde o retângulo da página fica no container, em pixels. */
  private naTela(viewer: PDFViewer, local: Retangulo): { left: number; top: number; width: number; height: number } | undefined {
    // o pdfjs declara o getPageView sem tipos
    const pagina: PDFPageView | undefined = viewer.getPageView(local.pagina - 1);
    if (!pagina) return undefined;
    const div = pagina.div;
    // o viewport já leva a escala e a conversão de pontos para pixels de CSS
    const escala = pagina.viewport.scale;
    const borda = div.clientLeft;
    return {
      left: div.offsetLeft + borda + local.x * escala,
      top: div.offsetTop + borda + local.y * escala,
      width: local.largura * escala,
      height: local.altura * escala,
    };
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
    eventBus.on("pagesinit", () => {
      const mantem = this.mantem;
      this.mantem = undefined;
      viewer.currentScaleValue = mantem?.escala ?? "page-width";
      if (mantem) this.container().nativeElement.scrollTo({ top: mantem.topo, left: mantem.esquerda });
      this.leiaute.update(n => n + 1);
    });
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
