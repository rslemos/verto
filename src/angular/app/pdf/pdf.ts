import { getDocument } from "pdfjs-dist";
import { GlobalWorkerOptions } from "pdfjs-dist";
import { InvalidPDFException } from "pdfjs-dist";
import type { PDFDocumentProxy } from "pdfjs-dist";
import type { TextContent } from "pdfjs-dist/types/src/display/api";

// copiado pelo build como asset (angular.json)
GlobalWorkerOptions.workerSrc = "pdfjs/pdf.worker.min.mjs";

/** Um trecho de texto da página e a caixa que ele ocupa. */
export interface Texto {
  readonly texto: string;
  /** A partir de 1. */
  readonly pagina: number;
  readonly x: number;
  readonly y: number;
  readonly largura: number;
  readonly altura: number;
}

/**
 * O PDF lido. Tudo o que sai daqui vem medido como no pdfplumber e na tela: em pontos, x da esquerda para a direita,
 * y do topo para baixo. O sistema do próprio PDF (y de baixo para cima) não passa desta camada.
 */
export interface Pdf {
  readonly paginas: number;
  /** Os trechos de texto da página (a partir de 1), sem os que são só espaço. */
  textos(pagina: number): Promise<readonly Texto[]>;
  fecha(): Promise<void>;
}

type ItemDeTexto = Extract<TextContent["items"][number], { str: string }>;

class PdfDoPdfjs implements Pdf {
  constructor(readonly documento: PDFDocumentProxy) {}

  get paginas(): number {
    return this.documento.numPages;
  }

  async textos(pagina: number): Promise<readonly Texto[]> {
    const pag = await this.documento.getPage(pagina);
    const viewport = pag.getViewport({ scale: 1 });
    const { items } = await pag.getTextContent();
    return items
      .filter((item): item is ItemDeTexto => "str" in item && item.str.trim() !== "")
      .map(item => {
        // o pdfjs dá a linha de base, com y de baixo para cima; o viewport vira para o topo
        const [x, base] = viewport.convertToViewportPoint(item.transform[4], item.transform[5]);
        return { texto: item.str.trim(), pagina, x, y: base - item.height, largura: item.width, altura: item.height };
      });
  }

  async fecha(): Promise<void> {
    // o visualizador pode ter pedido páginas que ainda não chegaram: com o PDF já fechado, a recusa delas ficaria
    // solta dentro do pdfjs
    await Promise.allSettled(Array.from({ length: this.paginas }, (_, i) => this.documento.getPage(i + 1)));
    return this.documento.loadingTask.destroy();
  }
}

/** O documento do pdfjs por trás do `Pdf`, para quem o desenha na tela. */
export function documentoPdfjs(pdf: Pdf): PDFDocumentProxy {
  if (!(pdf instanceof PdfDoPdfjs)) throw new Error("o Pdf não foi aberto por esta camada");
  return pdf.documento;
}

/** O PDF lido, ou `undefined` se os bytes não formam um PDF (inclusive PDF quebrado). */
export async function abre(bytes: Uint8Array): Promise<Pdf | undefined> {
  const tarefa = getDocument({ data: bytes });
  try {
    return new PdfDoPdfjs(await tarefa.promise);
  } catch (erro) {
    // a tarefa que falha não se fecha sozinha: sem isso, cada arquivo que não é PDF deixa um worker vivo
    await tarefa.destroy();
    // só "não é PDF": falha do worker, senha etc. não podem virar "não reconhecido" calados
    if (erro instanceof InvalidPDFException) return undefined;
    throw erro;
  }
}
