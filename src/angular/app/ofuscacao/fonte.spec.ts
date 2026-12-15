import { PDFDocument } from "pdf-lib";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { leFonte } from "./fonte";

async function fonteSimples(encoding?: string) {
  const doc = await PDFDocument.create();
  return leFonte(doc.context.obj({
    Type: "Font", Subtype: "Type1", BaseFont: "Helvetica", FirstChar: 0, Widths: Array<number>(256).fill(500),
    ...(encoding === undefined ? {} : { Encoding: encoding }),
  }));
}

describe("leFonte, fonte simples sem ToUnicode", () => {
  it("lê as letras acentuadas da WinAnsi", async () => {
    const fonte = await fonteSimples("WinAnsiEncoding");

    expect([0xed, 0xe7, 0xc3, 0x9e].map(c => fonte.caractere(c))).toEqual(["í", "ç", "Ã", "ž"]);
  });

  it("lê as letras acentuadas da MacRoman", async () => {
    const fonte = await fonteSimples("MacRomanEncoding");

    expect([0x92, 0x8d, 0xcc].map(c => fonte.caractere(c))).toEqual(["í", "ç", "Ã"]);
  });

  it("lê a pontuação da codificação nomeada", async () => {
    const fonte = await fonteSimples("WinAnsiEncoding");

    expect([0x2c, 0x2e, 0x3a, 0x24].map(c => fonte.caractere(c))).toEqual([",", ".", ":", "$"]);
  });

  it("substitui só por letras ASCII, mesmo lendo os acentos", async () => {
    const fonte = await fonteSimples("WinAnsiEncoding");

    // ł não está na WinAnsi
    expect(String.fromCharCode(fonte.codigo("ł") ?? 0)).toMatch(/^[a-z]$/);
  });

  it("sem codificação nomeada, lê só letras e dígitos ASCII", async () => {
    const fonte = await fonteSimples();

    expect([0x61, 0x35, 0xed, 0x2c].map(c => fonte.caractere(c))).toEqual(["a", "5", undefined, undefined]);
  });

  it("dá o código de cada caractere da codificação", async () => {
    const fonte = await fonteSimples("WinAnsiEncoding");

    expect(["a", "Z", "7", ",", " ", "í"].map(c => fonte.codigo(c))).toEqual([0x61, 0x5a, 0x37, 0x2c, 0x20, 0xed]);
  });

  it("dá um substituto fixo da mesma faixa ao caractere fora da fonte", async () => {
    const fonte = await fonteSimples();

    const substituto = fonte.codigo("é");

    expect(String.fromCharCode(substituto ?? 0)).toMatch(/^[a-z]$/);
    expect(fonte.codigo("é")).toBe(substituto);
  });

  it("não dá código à pontuação fora da fonte", async () => {
    const fonte = await fonteSimples();

    expect(fonte.codigo(":")).toBeUndefined();
  });
});
