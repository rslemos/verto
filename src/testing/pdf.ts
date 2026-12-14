import { PDFDocument } from "pdf-lib";
import { onTestFinished } from "vitest";
import { abre } from "../angular/app/pdf/pdf";
import type { Pdf } from "../angular/app/pdf/pdf";

/** Um PDF de uma página com o texto dado. O PDF é fechado ao fim do teste. */
export async function pdfDeTeste(texto = "um PDF qualquer"): Promise<Pdf> {
  const doc = await PDFDocument.create();
  doc.addPage().drawText(texto, { x: 50, y: 700 });
  const pdf = await abre(await doc.save());
  if (!pdf) throw new Error("o pdf-lib não gerou um PDF");
  onTestFinished(() => pdf.fecha());
  return pdf;
}
