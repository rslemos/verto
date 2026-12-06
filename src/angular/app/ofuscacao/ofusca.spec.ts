import { PDFDocument } from "pdf-lib";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ofusca } from "./ofusca";

async function pdf(preenche: (doc: PDFDocument) => void, useObjectStreams = true): Promise<File> {
  const doc = await PDFDocument.create();
  doc.addPage();
  preenche(doc);
  return new File([new Uint8Array(await doc.save({ useObjectStreams }))], "extrato.pdf", { type: "application/pdf" });
}

async function texto(blob: Blob): Promise<string> {
  return new TextDecoder("latin1").decode(await blob.arrayBuffer());
}

async function abre(blob: Blob): Promise<PDFDocument> {
  return PDFDocument.load(await blob.arrayBuffer(), { updateMetadata: false });
}

describe("ofusca", () => {
  it("embaralha título, autor, assunto e palavras-chave, mantendo o formato", async () => {
    const original = await pdf(doc => {
      doc.setTitle("Posição Consolidada - CPF 123.456.789-00");
      doc.setAuthor("Fulano de Tal");
      doc.setSubject("Conta 12345-6");
      doc.setKeywords(["extrato", "2026"]);
    });

    const ofuscado = await abre(await ofusca(original));

    expect(ofuscado.getTitle()).toMatch(/^[A-Z][a-z]{6} [A-Z][a-z]{10} - [A-Z]{3} \d{3}\.\d{3}\.\d{3}-\d{2}$/);
    expect(ofuscado.getAuthor()).toMatch(/^[A-Z][a-z]{5} [a-z]{2} [A-Z][a-z]{2}$/);
    expect(ofuscado.getAuthor()).not.toBe("Fulano de Tal");
    expect(ofuscado.getSubject()).toMatch(/^[A-Z][a-z]{4} \d{5}-\d$/);
    expect(ofuscado.getKeywords()).toMatch(/^[a-z]{7} \d{4}$/);
  });

  it("mantém o software que gerou o PDF e as datas", async () => {
    const criacao = new Date("2026-11-03T10:20:30Z");
    const original = await pdf(doc => {
      doc.setCreator("Gerador de Extratos 4.2");
      doc.setProducer("Biblioteca PDF 1.0");
      doc.setCreationDate(criacao);
    });

    const ofuscado = await abre(await ofusca(original));

    expect(ofuscado.getCreator()).toBe("Gerador de Extratos 4.2");
    expect(ofuscado.getProducer()).toBe("Biblioteca PDF 1.0");
    expect(ofuscado.getCreationDate()).toEqual(criacao);
  });

  it("grava com object streams quando o original usa", async () => {
    const original = await pdf(doc => doc.setTitle("Extrato"), true);

    expect(await texto(await ofusca(original))).toContain("/ObjStm");
  });

  it("grava sem object streams quando o original não usa", async () => {
    const original = await pdf(doc => doc.setTitle("Extrato"), false);

    expect(await texto(await ofusca(original))).not.toContain("/ObjStm");
  });

  it("mantém as páginas", async () => {
    const original = await pdf(doc => doc.addPage([300, 400]));

    const ofuscado = await abre(await ofusca(original));

    expect(ofuscado.getPages().map(p => p.getSize())).toEqual([
      { width: 595.28, height: 841.89 },
      { width: 300, height: 400 },
    ]);
  });
});
