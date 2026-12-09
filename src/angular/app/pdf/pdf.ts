import { getDocument } from "pdfjs-dist";
import { GlobalWorkerOptions } from "pdfjs-dist";
import { InvalidPDFException } from "pdfjs-dist";
import type { PDFDocumentProxy } from "pdfjs-dist";

// copiado pelo build como asset (angular.json)
GlobalWorkerOptions.workerSrc = "pdfjs/pdf.worker.min.mjs";

export type Pdf = PDFDocumentProxy;

/** O PDF lido, ou `undefined` se os bytes não formam um PDF (inclusive PDF quebrado). */
export async function abre(bytes: Uint8Array): Promise<Pdf | undefined> {
  const tarefa = getDocument({ data: bytes });
  try {
    return await tarefa.promise;
  } catch (erro) {
    // a tarefa que falha não se fecha sozinha: sem isso, cada arquivo que não é PDF deixa um worker vivo
    await tarefa.destroy();
    // só "não é PDF": falha do worker, senha etc. não podem virar "não reconhecido" calados
    if (erro instanceof InvalidPDFException) return undefined;
    throw erro;
  }
}
