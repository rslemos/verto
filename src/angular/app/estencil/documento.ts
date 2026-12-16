import type { Pdf } from "../pdf/pdf";

/** O arquivo já gravado com o mesmo conteúdo: quando, e por qual estêncil. */
export interface Importado {
  readonly quando: Date;
  /** O nome do estêncil que gravou o arquivo, como em "pagamento do BNDES". */
  readonly estencil: string;
}

/** Procura o arquivo já gravado com o conteúdo dado. */
export type ConsultaImportado = (conteudo: Blob) => Promise<Importado | undefined>;

/** O arquivo recebido, nas formas que os estênceis pedem. */
export interface Documento {
  readonly nome: string;
  comoBlob(): Blob;
  /** `undefined` se o arquivo não é PDF (inclusive PDF quebrado). */
  comoPdf(): Promise<Pdf | undefined>;
  /** `undefined` se nenhum arquivo com o mesmo conteúdo foi gravado. */
  jaImportado(): Promise<Importado | undefined>;
}

/** O documento de quem o abriu, e por isso precisa fechá-lo; cada forma é preparada só quando pedida, e uma vez só. */
export class DocumentoAberto implements Documento, AsyncDisposable {
  private pdf: Promise<Pdf | undefined> | undefined;
  private importado: Promise<Importado | undefined> | undefined;

  readonly nome: string;

  /** A consulta fica de fora: assim o documento não depende do banco. */
  constructor(
    private readonly file: File,
    private readonly consultaImportado: ConsultaImportado,
  ) {
    this.nome = file.name;
  }

  comoBlob(): Blob {
    return this.file;
  }

  comoPdf(): Promise<Pdf | undefined> {
    return this.pdf ??= abrePdf(this.file);
  }

  jaImportado(): Promise<Importado | undefined> {
    return this.importado ??= this.consultaImportado(this.file);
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
