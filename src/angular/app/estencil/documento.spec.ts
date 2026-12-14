import { PDFDocument } from "pdf-lib";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { DocumentoAberto } from "./documento";

async function bytesDePdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.addPage().drawText("um PDF qualquer");
  return doc.save();
}

function arquivo(conteudo: BlobPart, nome = "extrato.pdf"): File {
  return new File([conteudo], nome, { type: "application/pdf" });
}

describe("DocumentoAberto", () => {
  it("dá o próprio arquivo como blob", async () => {
    const file = arquivo("conteúdo");
    await using documento = new DocumentoAberto(file);
    expect(documento.comoBlob()).toBe(file);
  });

  it("tem o nome do arquivo", async () => {
    await using documento = new DocumentoAberto(arquivo("conteúdo", "extrato de março.pdf"));
    expect(documento.nome).toBe("extrato de março.pdf");
  });

  it("lê o PDF", async () => {
    await using documento = new DocumentoAberto(arquivo(new Uint8Array(await bytesDePdf())));
    const textos = await (await documento.comoPdf())?.textos(1);
    expect(textos?.map(t => t.texto)).toEqual(["um PDF qualquer"]);
  });

  it("lê o PDF uma vez só, por mais que seja pedido", async () => {
    await using documento = new DocumentoAberto(arquivo(new Uint8Array(await bytesDePdf())));
    expect(await documento.comoPdf()).toBe(await documento.comoPdf());
  });

  it("não dá PDF de um arquivo que não é PDF", async () => {
    await using documento = new DocumentoAberto(arquivo("só texto", "nota.txt"));
    expect(await documento.comoPdf()).toBeUndefined();
  });

  it("não dá PDF de um arquivo com extensão .pdf que não é PDF", async () => {
    await using documento = new DocumentoAberto(arquivo("não sou PDF"));
    expect(await documento.comoPdf()).toBeUndefined();
  });

  it("não dá PDF de um arquivo que começa como PDF mas não é", async () => {
    await using documento = new DocumentoAberto(arquivo("%PDF-1.7\nnão sou PDF"));
    expect(await documento.comoPdf()).toBeUndefined();
  });

  it("não dá PDF de um PDF quebrado", async () => {
    const inteiro = await bytesDePdf();
    await using documento = new DocumentoAberto(arquivo(inteiro.slice(0, inteiro.length / 2)));
    expect(await documento.comoPdf()).toBeUndefined();
  });
});
