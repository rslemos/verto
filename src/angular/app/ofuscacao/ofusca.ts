import { PDFDict } from "pdf-lib";
import { PDFDocument } from "pdf-lib";
import { PDFHexString } from "pdf-lib";
import { PDFString } from "pdf-lib";
import { embaralha } from "./embaralha";
import { ofuscaTexto } from "./texto";

// Software que gerou o PDF (pista para reconhecer o documento, não é dado pessoal) e datas.
const METADADOS_MANTIDOS = new Set(["/Creator", "/Producer", "/CreationDate", "/ModDate", "/Trapped"]);

function textoPdf(texto: string): PDFString | PDFHexString {
  // texto ASCII vira string literal, como costuma vir; o resto vai em hex (UTF-16), que aceita qualquer caractere
  if (!/^[\x20-\x7e]*$/.test(texto)) return PDFHexString.fromText(texto);
  return PDFString.of(texto.replace(/[\\()]/g, c => `\\${c}`));
}

function ofuscaMetadados(doc: PDFDocument): void {
  const info = doc.context.lookup(doc.context.trailerInfo.Info);
  if (!(info instanceof PDFDict)) return;
  for (const [chave, valor] of info.entries()) {
    if (METADADOS_MANTIDOS.has(chave.toString())) continue;
    if (valor instanceof PDFString || valor instanceof PDFHexString)
      info.set(chave, textoPdf(embaralha(valor.decodeText())));
  }
}

/**
 * Grava no mesmo formato do original. Sem object streams, o que estava comprimido dentro deles sai solto e o arquivo
 * pode triplicar; com eles, um PDF clássico mudaria de formato.
 */
function usaObjectStreams(pdf: Uint8Array): boolean {
  return new TextDecoder("latin1").decode(pdf).includes("/ObjStm");
}

/** Devolve uma cópia do PDF com os dados pessoais embaralhados e a mesma aparência. */
export async function ofusca(file: File): Promise<Blob> {
  const original = new Uint8Array(await file.arrayBuffer());
  // sem updateMetadata, a pdf-lib carimbaria o próprio nome como Producer
  const doc = await PDFDocument.load(original, { updateMetadata: false });
  ofuscaMetadados(doc);
  ofuscaTexto(doc);
  const bytes = await doc.save({ useObjectStreams: usaObjectStreams(original) });
  // a pdf-lib tipa o resultado como Uint8Array<ArrayBufferLike>; o Blob quer ArrayBuffer de verdade
  return new Blob([new Uint8Array(bytes)], { type: "application/pdf" });
}
