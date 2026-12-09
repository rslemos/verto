import { PDFDocument } from "pdf-lib";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { abre } from "./pdf";

describe("Pdf", () => {
  it("dá o texto da página medido do topo, como o pdfplumber", async () => {
    const doc = await PDFDocument.create();
    // a pdf-lib mede de baixo: a linha de base fica 100 pontos abaixo do topo de uma página de 800
    doc.addPage([600, 800]).drawText("Total", { x: 50, y: 700, size: 10 });
    doc.addPage([600, 800]).drawText("Outra", { x: 50, y: 700, size: 10 });
    const pdf = await abre(await doc.save());
    if (!pdf) throw new Error("não abriu o PDF");
    try {
      const [texto, ...resto] = await pdf.textos(1);
      expect(resto).toEqual([]);
      expect(texto?.texto).toBe("Total");
      expect(texto?.pagina).toBe(1);
      expect(texto?.x).toBeCloseTo(50);
      expect(texto?.altura).toBeCloseTo(10);
      expect((texto?.y ?? 0) + (texto?.altura ?? 0)).toBeCloseTo(100);
    } finally {
      await pdf.fecha();
    }
  });

  it("conta as páginas e dá o texto de cada uma", async () => {
    const doc = await PDFDocument.create();
    doc.addPage().drawText("Primeira");
    doc.addPage().drawText("Segunda");
    const pdf = await abre(await doc.save());
    if (!pdf) throw new Error("não abriu o PDF");
    try {
      expect(pdf.paginas).toBe(2);
      expect((await pdf.textos(2)).map(t => [t.texto, t.pagina])).toEqual([["Segunda", 2]]);
    } finally {
      await pdf.fecha();
    }
  });
});
