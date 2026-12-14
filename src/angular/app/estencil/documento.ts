import type { Pdf } from "../pdf/pdf";

/** O arquivo recebido, nas formas que os estênceis pedem. */
export interface Documento {
  readonly nome: string;
  comoBlob(): Blob;
  /** `undefined` se o arquivo não é PDF (inclusive PDF quebrado). */
  comoPdf(): Promise<Pdf | undefined>;
}

/** O documento de quem o abriu, e por isso precisa fechá-lo; cada forma é preparada só quando pedida, e uma vez só. */
export class DocumentoAberto implements Documento, AsyncDisposable {
  private pdf: Promise<Pdf | undefined> | undefined;

  readonly nome: string;

  constructor(private readonly file: File) {
    this.nome = file.name;
  }

  comoBlob(): Blob {
    return this.file;
  }

  comoPdf(): Promise<Pdf | undefined> {
    return this.pdf ??= abrePdf(this.file);
  }

  async [Symbol.asyncDispose](): Promise<void> {
    // sem isso, cada PDF deixa um worker vivo
    await (await this.pdf)?.fecha();
  }
}

async function abrePdf(file: File): Promise<Pdf | undefined> {
  // sob demanda: o pdfjs só é carregado quando algum estêncil pede o PDF, não na abertura do app
  const { abre } = await import("../pdf/pdf");
  return abre(new Uint8Array(await file.arrayBuffer()));
}
