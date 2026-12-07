import { decodePDFRawStream } from "pdf-lib";
import { PDFDict } from "pdf-lib";
import { PDFDocument } from "pdf-lib";
import { PDFName } from "pdf-lib";
import { PDFRawStream } from "pdf-lib";
import type { PDFRef } from "pdf-lib";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { tokeniza } from "./conteudo";
import { FonteNaoSuportada } from "./fonte";
import { ofuscaTexto } from "./texto";

// Fonte inventada: código → caractere e largura (milésimos). Larguras diferentes para a posição denunciar a letra.
const GLIFOS: readonly (readonly [number, string, number])[] = [
  [1, "A", 600], [2, "B", 700], [3, "a", 400], [4, "b", 500], [5, "1", 550], [6, "2", 550], [7, " ", 300],
];
const LARGURA = new Map(GLIFOS.map(([codigo, , largura]) => [codigo, largura]));
const CARACTERE = new Map(GLIFOS.map(([codigo, caractere]) => [codigo, caractere]));
const hex4 = (n: number) => n.toString(16).toUpperCase().padStart(4, "0");

function fonteType0(doc: PDFDocument): PDFRef {
  const cmap = "beginbfchar\n" + GLIFOS.map(([c, t]) => `<${hex4(c)}> <${hex4(t.charCodeAt(0))}>`).join("\n") + "\nendbfchar";
  const descendente = doc.context.obj({
    Type: "Font", Subtype: "CIDFontType2", BaseFont: "Inventada", DW: 1000,
    W: [1, GLIFOS.map(([, , largura]) => largura)],
  });
  return doc.context.register(doc.context.obj({
    Type: "Font", Subtype: "Type0", BaseFont: "Inventada", Encoding: "Identity-H",
    DescendantFonts: [doc.context.register(descendente)],
    ToUnicode: doc.context.register(doc.context.stream(cmap)),
  }));
}

async function pdfCom(conteudo: string): Promise<PDFDocument> {
  const doc = await PDFDocument.create();
  const pagina = doc.addPage();
  pagina.node.set(PDFName.of("Resources"), doc.context.obj({ Font: { F1: fonteType0(doc) } }));
  pagina.node.set(PDFName.of("Contents"), doc.context.register(doc.context.flateStream(conteudo)));
  return doc;
}

function conteudo(doc: PDFDocument): string {
  const stream = doc.context.lookup(doc.getPage(0).node.get(PDFName.of("Contents")));
  if (!(stream instanceof PDFRawStream)) throw new Error("sem conteúdo");
  return String.fromCharCode(...decodePDFRawStream(stream).decode());
}

/** Interpreta o pouco que os testes usam (Td, T*, TL, Tj de 2 bytes, fonte 10) e diz onde cada glifo cai. */
function glifos(texto: string): { caractere: string; x: number; y: number }[] {
  const saida: { caractere: string; x: number; y: number }[] = [];
  let linha = { x: 0, y: 0 };
  let x = 0;
  let entrelinha = 0;
  const pilha: number[] = [];
  for (const token of tokeniza(Uint8Array.from(texto, c => c.charCodeAt(0)))) {
    if (token.tipo === "numero") pilha.push(token.valor);
    if (token.tipo === "string") {
      for (let i = 0; i < token.bytes.length; i += 2) {
        const codigo = ((token.bytes[i] ?? 0) << 8) | (token.bytes[i + 1] ?? 0);
        saida.push({ caractere: CARACTERE.get(codigo) ?? "?", x, y: linha.y });
        x += (LARGURA.get(codigo) ?? 0) / 1000 * 10;
      }
    }
    if (token.tipo !== "operador") continue;
    if (token.valor === "Td") {
      const [tx = 0, ty = 0] = pilha.slice(-2);
      linha = { x: linha.x + tx, y: linha.y + ty };
      x = linha.x;
    }
    if (token.valor === "TL") entrelinha = pilha.at(-1) ?? 0;
    if (token.valor === "T*") {
      linha = { x: linha.x, y: linha.y - entrelinha };
      x = linha.x;
    }
    if (token.valor !== "Tj") pilha.length = 0;
  }
  return saida;
}

const faixa = (c: string) => /\d/.test(c) ? "9" : /[A-Z]/.test(c) ? "A" : /[a-z]/.test(c) ? "a" : c;

// "Ab 1a", uma letra por Td, cada avanço exatamente a largura da letra original
const PALAVRAS = "BT /F1 10 Tf 0 0 Td <0001> Tj 6 0 Td <0004> Tj 5 0 Td <0007> Tj 3 0 Td <0005> Tj 5.5 0 Td <0003> Tj ET";

describe("ofuscaTexto", () => {
  it("troca cada letra e dígito por outro da mesma faixa que existe na fonte, e mantém o espaço", async () => {
    const doc = await pdfCom(PALAVRAS);

    ofuscaTexto(doc);

    const texto = glifos(conteudo(doc)).map(g => g.caractere).join("");
    expect(Array.from(texto, faixa).join("")).toBe("Aa 9a");
    expect(texto[2]).toBe(" ");
  });

  it("posiciona as letras trocadas pela largura das letras novas, não das originais", async () => {
    for (let vez = 0; vez < 20; vez++) {
      const doc = await pdfCom(PALAVRAS);

      ofuscaTexto(doc);

      const [primeira, segunda] = glifos(conteudo(doc));
      const larguraNova = { A: 6, B: 7 }[primeira?.caractere as "A" | "B"];
      expect(segunda?.x).toBeCloseTo(larguraNova, 5);
    }
  });

  it("mantém onde começa cada palavra", async () => {
    for (let vez = 0; vez < 20; vez++) {
      const doc = await pdfCom(PALAVRAS);

      ofuscaTexto(doc);

      const posicoes = glifos(conteudo(doc)).map(g => g.x);
      expect(posicoes[0]).toBeCloseTo(0, 5);
      expect(posicoes[2]).toBeCloseTo(11, 5);
      expect(posicoes[3]).toBeCloseTo(14, 5);
    }
  });

  it("escolhe letras que cabem no espaço da palavra original", async () => {
    for (let vez = 0; vez < 20; vez++) {
      const doc = await pdfCom(PALAVRAS);

      ofuscaTexto(doc);

      // "Ab" tem 11 de largura; há trocas com a mesma largura (Ab, Ba), e a escolhida termina onde o espaço começa
      const [, segunda, espaco] = glifos(conteudo(doc));
      const fim = (segunda?.x ?? 0) + (segunda?.caractere === "a" ? 4 : 5);
      expect(fim).toBeCloseTo(espaco?.x ?? NaN, 5);
    }
  });

  it("volta a posição antes de mudar de linha com T*", async () => {
    for (let vez = 0; vez < 20; vez++) {
      const doc = await pdfCom("BT /F1 10 Tf 12 TL 0 0 Td <0001> Tj 6 0 Td <0003> Tj T* <0002> Tj ET");

      ofuscaTexto(doc);

      const [, , terceira] = glifos(conteudo(doc));
      expect(terceira?.x).toBeCloseTo(6, 5);
      expect(terceira?.y).toBe(-12);
    }
  });

  it("zera o kerning entre letras trocadas no TJ e mantém o espaço entre palavras", async () => {
    const doc = await pdfCom("BT /F1 10 Tf [<0001> -40 <0003> -300 <0004>] TJ ET");

    ofuscaTexto(doc);

    expect(conteudo(doc)).toMatch(/\[<\w{4}> 0 <\w{4}> -300 <\w{4}>\] TJ/);
  });

  it("embaralha também o texto de Form XObjects", async () => {
    const doc = await pdfCom("q /Fm1 Do Q");
    const formulario = doc.context.register(doc.context.flateStream("BT /F1 10 Tf <00010001000100010001> Tj ET", {
      Type: "XObject", Subtype: "Form", BBox: [0, 0, 100, 100],
    }));
    const recursos = doc.getPage(0).node.Resources();
    recursos?.set(PDFName.of("XObject"), doc.context.obj({ Fm1: formulario }));

    ofuscaTexto(doc);

    const stream = doc.context.lookup(formulario);
    if (!(stream instanceof PDFRawStream)) throw new Error("formulário sumiu");
    const texto = String.fromCharCode(...decodePDFRawStream(stream).decode());
    expect(texto).toMatch(/<(000[12]){5}>/);
    expect(stream.dict.get(PDFName.of("Subtype"))?.toString()).toBe("/Form");
  });

  it("recusa fonte que não sabe ler, em vez de deixar texto sem embaralhar", async () => {
    const doc = await pdfCom("BT /F2 10 Tf (abc) Tj ET");
    const fontes = doc.getPage(0).node.Resources()?.lookup(PDFName.of("Font"), PDFDict);
    fontes?.set(PDFName.of("F2"), doc.context.obj({ Type: "Font", Subtype: "Type3" }));

    expect(() => ofuscaTexto(doc)).toThrow(FonteNaoSuportada);
  });
});
