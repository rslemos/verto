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

  it("sorteia só letras e dígitos ASCII, mesmo lendo os acentos", async () => {
    const fonte = await fonteSimples("WinAnsiEncoding");

    expect(fonte.candidatos("minuscula").map(c => String.fromCharCode(c)).join("")).toBe("abcdefghijklmnopqrstuvwxyz");
    expect(fonte.candidatos("maiuscula").map(c => String.fromCharCode(c)).join("")).toBe("ABCDEFGHIJKLMNOPQRSTUVWXYZ");
    expect(fonte.candidatos("digito").map(c => String.fromCharCode(c)).join("")).toBe("0123456789");
  });

  it("sem codificação nomeada, lê só letras e dígitos ASCII", async () => {
    const fonte = await fonteSimples();

    expect([0x61, 0x35, 0xed, 0x2c].map(c => fonte.caractere(c))).toEqual(["a", "5", undefined, undefined]);
  });
});
