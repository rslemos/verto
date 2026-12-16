import { PDFDocument } from "pdf-lib";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Falsos } from "./falsos";
import { Ofuscacao } from "./ofuscacao";

async function comTitulo(titulo: string): Promise<Blob> {
  const doc = await PDFDocument.create();
  doc.addPage();
  doc.setTitle(titulo);
  return new Blob([new Uint8Array(await doc.save())], { type: "application/pdf" });
}

async function titulo(blob: Blob): Promise<string | undefined> {
  return (await PDFDocument.load(await blob.arrayBuffer(), { updateMetadata: false })).getTitle();
}

describe("Ofuscacao", () => {
  it("dá o mesmo resultado às mesmas palavras preservadas", async () => {
    const ofuscacao = new Ofuscacao(await comTitulo("Saldo Total"), new Falsos());

    const primeiro = await ofuscacao.resultado("Saldo");

    expect(await ofuscacao.resultado("Saldo")).toBe(primeiro);
  });

  it("dá a cada resultado as suas palavras, mesmo quando um é pedido antes de o outro terminar", async () => {
    const ofuscacao = new Ofuscacao(await comTitulo("Saldo Total"), new Falsos());

    const [embaralhado, preservado] = await Promise.all([
      ofuscacao.resultado(""), ofuscacao.resultado("Saldo Total"),
    ]);

    expect(await titulo(embaralhado)).not.toBe("Saldo Total");
    expect(await titulo(preservado)).toBe("Saldo Total");
  });
});
