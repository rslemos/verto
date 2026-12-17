import { decodePDFRawStream } from "pdf-lib";
import { PDFArray } from "pdf-lib";
import { PDFDict } from "pdf-lib";
import { PDFDocument } from "pdf-lib";
import { PDFHexString } from "pdf-lib";
import { PDFName } from "pdf-lib";
import type { PDFObject } from "pdf-lib";
import { PDFRawStream } from "pdf-lib";
import { PDFString } from "pdf-lib";
import { StandardFonts } from "pdf-lib";
import type { PDFRef } from "pdf-lib";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { tokeniza } from "./conteudo";
import { Falsos } from "./falsos";
import { FonteNaoSuportada } from "./fonte";
import { MotorOfuscadora } from "./motor";
import { Preservadas } from "./preservadas";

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

async function ofusca(file: File, preservadas = ""): Promise<Blob> {
  const ofuscadora = await MotorOfuscadora.de(file, new Falsos());
  ofuscadora.config = { preservadas: new Preservadas(preservadas) };
  return ofuscadora.resultadoOfuscado();
}

/** Todo texto que dá para tirar do documento: strings (decodificadas) e streams (descomprimidos), inclusive os soltos. */
function todoTexto(doc: PDFDocument): string {
  const strings = (objeto: PDFObject | undefined): string[] =>
    objeto instanceof PDFString || objeto instanceof PDFHexString ? [objeto.decodeText()]
    : objeto instanceof PDFDict ? objeto.entries().flatMap(([, valor]) => strings(valor))
    : objeto instanceof PDFArray ? objeto.asArray().flatMap(strings)
    : objeto instanceof PDFRawStream ? [...strings(objeto.dict), String.fromCharCode(...decodePDFRawStream(objeto).decode())]
    : [];
  return [doc.context.trailerInfo.Info, ...doc.context.enumerateIndirectObjects().map(([, objeto]) => objeto)]
    .flatMap(strings).join("\n");
}

/** O documento montado no teste, ofuscado e lido de volta. */
async function ofuscado(doc: PDFDocument, preservadas = ""): Promise<PDFDocument> {
  return abre(await ofusca(new File([new Uint8Array(await doc.save())], "extrato.pdf"), preservadas));
}

describe("MotorOfuscadora, fora do texto das páginas", () => {
  it("embaralha título, autor, assunto e palavras-chave, mantendo o formato", async () => {
    const original = await pdf(doc => {
      doc.setTitle("Posição Consolidada - CPF 123.456.789-00");
      doc.setAuthor("Fulano de Tal");
      doc.setSubject("Conta 12345-6");
      doc.setKeywords(["extrato", "2026"]);
    });

    const ofuscado = await abre(await ofusca(original));

    expect(ofuscado.getTitle()).toMatch(/^[A-Z][a-z]* [A-Z][a-z]* - [A-Z]{3} \d{3}\.\d{3}\.\d{3}-\d{2}$/);
    expect(ofuscado.getTitle()?.split(" - ")[0]?.replace(" ", "")).toHaveLength(18);
    expect(ofuscado.getAuthor()).toMatch(/^[a-z]{4,12}$/);
    expect(ofuscado.getSubject()).toMatch(/^[A-Z][a-z]{4} \d{5}-\d$/);
    expect(ofuscado.getKeywords()).toMatch(/^[a-z]{7} \d{4}$/);
  });

  it("deixa como está o metadado cujas palavras estão todas na whitelist", async () => {
    const original = await pdf(doc => doc.setTitle("Posição Consolidada"));

    const ofuscado = await abre(await ofusca(original, "posição consolidada"));

    expect(ofuscado.getTitle()).toBe("Posição Consolidada");
  });

  it("embaralha o metadado inteiro quando uma palavra dele não está na whitelist", async () => {
    const original = await pdf(doc => doc.setSubject("Fulano de Tal"));

    const ofuscado = await abre(await ofusca(original, "de"));

    expect(ofuscado.getSubject()).toMatch(/^[A-Z][a-z]* [a-z]+ [A-Z][a-z]*$/);
    expect(ofuscado.getSubject()).not.toContain(" de ");
  });

  it("embaralha as strings de anotações, marcadores, formulários e objetos que nada referencia", async () => {
    const segredos = ["Fulano de Tal", "Beltrano", "Conta 12345-6", "123.456.789-00", "Sicrano"];
    const original = await pdf(doc => {
      const c = doc.context;
      const anotacao = c.obj({ Type: "Annot", Subtype: "Text", Rect: [0, 0, 10, 10], Contents: PDFString.of("Fulano de Tal"), T: PDFHexString.fromText("Beltrano") });
      doc.getPage(0).node.set(PDFName.of("Annots"), c.obj([c.register(anotacao)]));
      doc.catalog.set(PDFName.of("Outlines"), c.obj({ Type: "Outlines", First: c.register(c.obj({ Title: PDFString.of("Conta 12345-6") })) }));
      doc.catalog.set(PDFName.of("AcroForm"), c.obj({ Fields: [c.obj({ FT: "Tx", V: PDFString.of("123.456.789-00") })] }));
      c.register(c.obj({ Sobra: [PDFString.of("Sicrano")] }));
    });
    expect(todoTexto(await abre(original))).toContain("Sicrano");

    const tudo = todoTexto(await abre(await ofusca(original)));

    for (const segredo of segredos) expect(tudo).not.toContain(segredo);
    expect(tudo).toMatch(/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/);
  });

  it("tira o XMP", async () => {
    const original = await pdf(doc => {
      const xmp = doc.context.stream("<x:xmpmeta><dc:creator>Fulano de Tal</dc:creator></x:xmpmeta>", { Type: "Metadata", Subtype: "XML" });
      doc.catalog.set(PDFName.of("Metadata"), doc.context.register(xmp));
    });

    const ofuscado = await abre(await ofusca(original));

    expect(ofuscado.catalog.get(PDFName.of("Metadata"))).toBeUndefined();
    expect(todoTexto(ofuscado)).not.toContain("Fulano");
  });

  it("mantém o software que gerou o PDF", async () => {
    const original = await pdf(doc => {
      doc.setCreator("Gerador de Extratos 4.2");
      doc.setProducer("Biblioteca PDF 1.0");
    });

    const ofuscado = await abre(await ofusca(original));

    expect(ofuscado.getCreator()).toBe("Gerador de Extratos 4.2");
    expect(ofuscado.getProducer()).toBe("Biblioteca PDF 1.0");
  });

  it("troca as datas por outras válidas, mantendo a diferença entre elas", async () => {
    const criacao = new Date("2026-11-03T10:20:30Z");
    const original = await pdf(doc => {
      doc.setCreationDate(criacao);
      doc.setModificationDate(new Date("2026-11-05T08:00:00Z"));
    });

    const ofuscado = await abre(await ofusca(original));

    const novaCriacao = ofuscado.getCreationDate();
    const novaModificacao = ofuscado.getModificationDate();
    expect(novaCriacao?.getTime()).not.toBe(criacao.getTime());
    expect(novaCriacao?.getFullYear()).toBeGreaterThanOrEqual(1999);
    expect((novaModificacao?.getTime() ?? NaN) - (novaCriacao?.getTime() ?? NaN)).toBe(Date.UTC(2026, 10, 5, 8) - criacao.getTime());
  });

  it("anda as datas o mesmo tanto em todo resultado do mesmo arquivo", async () => {
    const original = await pdf(doc => doc.setCreationDate(new Date("2026-11-03T10:20:30Z")));
    const ofuscadora = await MotorOfuscadora.de(original, new Falsos());

    const primeiro = (await abre(await ofuscadora.resultadoOfuscado())).getCreationDate();
    const segundo = (await abre(await ofuscadora.resultadoOfuscado())).getCreationDate();

    expect(segundo?.getTime()).toBe(primeiro?.getTime());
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

// Fonte inventada: código → caractere e largura (milésimos). Larguras diferentes para a posição denunciar a letra.
const GLIFOS: readonly (readonly [number, string, number])[] = [
  [1, "A", 600], [2, "B", 700], [3, "a", 400], [4, "b", 500], [5, "1", 550], [6, "2", 550], [7, " ", 300], [8, "$", 550],
  [9, "0", 550],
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

describe("MotorOfuscadora, no texto das páginas", () => {
  it("troca cada letra e dígito por outro da mesma faixa que existe na fonte, e mantém o espaço", async () => {
    const doc = await pdfCom(PALAVRAS);

    const resultado = await ofuscado(doc);

    const texto = glifos(conteudo(resultado)).map(g => g.caractere).join("");
    expect(Array.from(texto, faixa).join("")).toBe("Aa 9a");
    expect(texto[2]).toBe(" ");
  });

  it("posiciona as letras trocadas pela largura das letras novas, não das originais", async () => {
    for (let vez = 0; vez < 20; vez++) {
      const doc = await pdfCom(PALAVRAS);

      const resultado = await ofuscado(doc);

      const [primeira, segunda] = glifos(conteudo(resultado));
      const larguraNova = { A: 6, B: 7 }[primeira?.caractere as "A" | "B"];
      expect(segunda?.x).toBeCloseTo(larguraNova, 5);
    }
  });

  it("mantém onde começa cada trecho, e as palavras dele seguem as letras novas", async () => {
    for (let vez = 0; vez < 20; vez++) {
      const doc = await pdfCom(PALAVRAS);

      const resultado = await ofuscado(doc);

      const [primeira, segunda, espaco] = glifos(conteudo(resultado));
      const largura = (c: string | undefined) => (LARGURA.get(GLIFOS.find(([, caractere]) => caractere === c)?.[0] ?? 0) ?? 0) / 100;
      expect(primeira?.x).toBeCloseTo(0, 5);
      expect(espaco?.x).toBeCloseTo(largura(primeira?.caractere) + largura(segunda?.caractere), 5);
    }
  });

  it("sorteia as letras sem buscar a largura da palavra original", async () => {
    // "Ab" tem 11 de largura; "AA", "BB", "aa"… não têm, e saem também
    const larguras = new Set<number>();
    for (let vez = 0; vez < 50; vez++) {
      const doc = await pdfCom(PALAVRAS);

      const resultado = await ofuscado(doc);

      const [, , espaco] = glifos(conteudo(resultado));
      larguras.add(espaco?.x ?? NaN);
    }
    expect([...larguras].some(x => Math.abs(x - 11) > 0.01)).toBe(true);
  });

  it("volta a posição antes de mudar de linha com T*", async () => {
    for (let vez = 0; vez < 20; vez++) {
      const doc = await pdfCom("BT /F1 10 Tf 12 TL 0 0 Td <0001> Tj 6 0 Td <0003> Tj T* <0002> Tj ET");

      const resultado = await ofuscado(doc);

      const [, , terceira] = glifos(conteudo(resultado));
      expect(terceira?.x).toBeCloseTo(6, 5);
      expect(terceira?.y).toBe(-12);
    }
  });

  it("zera o kerning entre letras trocadas no TJ e mantém o espaço entre palavras", async () => {
    const doc = await pdfCom("BT /F1 10 Tf [<0001> -40 <0003> -300 <0004>] TJ ET");

    const resultado = await ofuscado(doc);

    expect(conteudo(resultado)).toMatch(/\[<\w{4}> 0 <\w{4}> -300 <\w{4}>\] TJ/);
  });

  it("embaralha também o texto de Form XObjects", async () => {
    const doc = await pdfCom("q /Fm1 Do Q");
    const formulario = doc.context.register(doc.context.flateStream("BT /F1 10 Tf <00010001000100010001> Tj ET", {
      Type: "XObject", Subtype: "Form", BBox: [0, 0, 100, 100],
    }));
    const recursos = doc.getPage(0).node.Resources();
    recursos?.set(PDFName.of("XObject"), doc.context.obj({ Fm1: formulario }));

    const resultado = await ofuscado(doc);

    const stream = resultado.context.lookup(formulario);
    if (!(stream instanceof PDFRawStream)) throw new Error("formulário sumiu");
    const texto = String.fromCharCode(...decodePDFRawStream(stream).decode());
    expect(texto).toMatch(/<(000[12]){5}>/);
    expect(stream.dict.get(PDFName.of("Subtype"))?.toString()).toBe("/Form");
  });

  it("deixa como está o trecho cujas palavras estão todas na whitelist", async () => {
    const doc = await pdfCom(PALAVRAS);

    const resultado = await ofuscado(doc, "ab 1a");

    expect(glifos(conteudo(resultado)).map(g => g.caractere).join("")).toBe("Ab 1a");
  });

  it("embaralha o trecho inteiro quando uma palavra dele não está na whitelist", async () => {
    let mudou = false;
    for (let vez = 0; vez < 20; vez++) {
      const doc = await pdfCom(PALAVRAS);

      const resultado = await ofuscado(doc, "ab");

      const texto = glifos(conteudo(resultado)).map(g => g.caractere).join("");
      expect(Array.from(texto, faixa).join("")).toBe("Aa 9a");
      mudou ||= !texto.startsWith("Ab");
    }
    expect(mudou).toBe(true);
  });

  it("troca o trecho que casa com o s///, mesmo para um texto mais curto", async () => {
    const doc = await pdfCom(PALAVRAS);

    const resultado = await ofuscado(doc, String.raw`s/Ab \d\w/Ba/`);

    expect(glifos(conteudo(resultado))).toEqual([
      { caractere: "B", x: 0, y: 0 },
      { caractere: "a", x: 7, y: 0 },
    ]);
  });

  it("ofusca o trecho cuja troca tem caractere que a fonte não desenha", async () => {
    const doc = await pdfCom(PALAVRAS);

    const resultado = await ofuscado(doc, "s/Ab 1a/Xy/");

    const texto = glifos(conteudo(resultado)).map(g => g.caractere).join("");
    expect(Array.from(texto, faixa).join("")).toBe("Aa 9a");
  });

  it("reconhece a palavra da whitelist mesmo com pontuação colada", async () => {
    const doc = await pdfCom("BT /F1 10 Tf 0 0 Td <0002> Tj 7 0 Td <0008> Tj 5.5 0 Td <0007> Tj ET");

    const resultado = await ofuscado(doc, "b");

    expect(glifos(conteudo(resultado)).map(g => g.caractere).join("")).toBe("B$ ");
  });

  it("separa palavras por um salto grande, mesmo sem espaço desenhado", async () => {
    for (let vez = 0; vez < 20; vez++) {
      // "Ab" e, 50 adiante na mesma linha, "Ba": só a primeira está na whitelist
      const doc = await pdfCom("BT /F1 10 Tf 0 0 Td <0001> Tj 6 0 Td <0004> Tj 50 0 Td <0002> Tj 7 0 Td <0003> Tj ET");

      const resultado = await ofuscado(doc, "ab");

      const [a, b, ...resto] = glifos(conteudo(resultado));
      expect(`${a?.caractere}${b?.caractere}`).toBe("Ab");
      expect(resto.map(g => faixa(g.caractere)).join("")).toBe("Aa");
    }
  });

  it("não põe zero à esquerda num número, mas sorteia zero no meio dele", async () => {
    // "12 01", numa fonte com os dígitos 0, 1 e 2: só o 1 de "12" não pode virar 0; o 0 de "01" pode ficar ou mudar
    const conteudoNumeros = "BT /F1 10 Tf 0 0 Td <0005> Tj 5.5 0 Td <0006> Tj 5.5 0 Td <0007> Tj 3 0 Td <0009> Tj 5.5 0 Td <0005> Tj ET";
    const vistos = new Set<string>();
    // o zero só sai quando o sorteio dá zero (1 em 10): o substituto de um dígito fora da fonte nunca é zero
    for (let vez = 0; vez < 200; vez++) {
      const resultado = await ofuscado(await pdfCom(conteudoNumeros));

      const texto = glifos(conteudo(resultado)).map(g => g.caractere).join("");
      expect(texto).toMatch(/^[12][012] [012][012]$/);
      vistos.add(texto.slice(1, 2));
    }
    expect(vistos).toContain("0");
  });

  it("dá a cada resultado a configuração do momento, sempre a partir do original", async () => {
    const doc = await pdfCom("q /Fm1 Do Q");
    const formulario = doc.context.register(doc.context.flateStream("BT /F1 10 Tf <0001> Tj 6 0 Td <0004> Tj ET", {
      Type: "XObject", Subtype: "Form", BBox: [0, 0, 100, 100],
    }));
    doc.getPage(0).node.Resources()?.set(PDFName.of("XObject"), doc.context.obj({ Fm1: formulario }));
    const arquivo = new File([new Uint8Array(await doc.save())], "extrato.pdf");
    const ofuscadora = await MotorOfuscadora.de(arquivo, new Falsos());
    const textoDoFormulario = async () => {
      const stream = (await abre(await ofuscadora.resultadoOfuscado())).context.lookup(formulario);
      if (!(stream instanceof PDFRawStream)) throw new Error("formulário sumiu");
      return String.fromCharCode(...decodePDFRawStream(stream).decode());
    };

    const original = "<0001> Tj 6 0 Td <0004> Tj";
    const primeiro = await textoDoFormulario();
    ofuscadora.config = { preservadas: new Preservadas("ab") };
    expect(await textoDoFormulario()).toContain(original);
    ofuscadora.config = { preservadas: new Preservadas("") };
    expect(await textoDoFormulario()).toBe(primeiro);
  });

  it("dá o mesmo falso ao mesmo trecho, no documento e entre documentos", async () => {
    const linhas = "BT /F1 10 Tf 12 TL 0 0 Td <00010003000200040005> Tj T* <00010003000200040005> Tj ET";
    const falsos = new Falsos();
    const ofusca = async () => {
      const arquivo = new File([new Uint8Array(await (await pdfCom(linhas)).save())], "extrato.pdf");
      const ofuscadora = await MotorOfuscadora.de(arquivo, falsos);
      return glifos(conteudo(await abre(await ofuscadora.resultadoOfuscado()))).map(g => g.caractere).join("");
    };

    const primeiro = await ofusca();
    const segundo = await ofusca();

    expect(primeiro.slice(0, 5)).toBe(primeiro.slice(5));
    expect(segundo).toBe(primeiro);
  });

  it("recusa fonte que não sabe ler, em vez de deixar texto sem embaralhar", async () => {
    const doc = await pdfCom("BT /F2 10 Tf (abc) Tj ET");
    const fontes = doc.getPage(0).node.Resources()?.lookup(PDFName.of("Font"), PDFDict);
    fontes?.set(PDFName.of("F2"), doc.context.obj({ Type: "Font", Subtype: "Type3" }));

    await expect(ofuscado(doc)).rejects.toThrow(FonteNaoSuportada);
  });
});

/** Uma página com a fonte simples WinAnsi sem ToUnicode (como a Helvetica dos contracheques), todas as letras de 0,5. */
async function pdfComWinAnsi(conteudo: string): Promise<PDFDocument> {
  const doc = await PDFDocument.create();
  const pagina = doc.addPage();
  const fonte = doc.context.register(doc.context.obj({
    Type: "Font", Subtype: "Type1", BaseFont: "Helvetica", Encoding: "WinAnsiEncoding",
    FirstChar: 0, Widths: Array<number>(256).fill(500),
  }));
  pagina.node.set(PDFName.of("Resources"), doc.context.obj({ Font: { F1: fonte } }));
  pagina.node.set(PDFName.of("Contents"), doc.context.register(doc.context.flateStream(conteudo)));
  return doc;
}

/** O texto das strings do conteúdo, um caractere WinAnsi por byte. */
function textoWinAnsi(doc: PDFDocument): string {
  const bytes = tokeniza(Uint8Array.from(conteudo(doc), c => c.charCodeAt(0))).flatMap(t => t.tipo === "string" ? [...t.bytes] : []);
  return new TextDecoder("windows-1252").decode(Uint8Array.from(bytes));
}

describe("MotorOfuscadora, fonte simples sem ToUnicode", () => {
  it("deixa como está a palavra acentuada da whitelist", async () => {
    const doc = await pdfComWinAnsi("BT /F1 10 Tf 0 0 Td (Período: Crédito) Tj ET");

    const resultado = await ofuscado(doc, "período crédito");

    expect(textoWinAnsi(resultado)).toBe("Período: Crédito");
  });

  it("troca o trecho que casa com o s///, mesmo para um texto mais longo", async () => {
    const doc = await pdfComWinAnsi("BT /F1 10 Tf 0 0 Td (BNDES) Tj ET");

    const resultado = await ofuscado(doc, "s/BNDES/Banco Verto/");

    expect(textoWinAnsi(resultado)).toBe("Banco Verto");
  });

  it("deixa o rótulo capturado pelo regex e ofusca o valor no mesmo trecho", async () => {
    const valores = new Set<string>();
    for (let vez = 0; vez < 20; vez++) {
      const doc = await pdfComWinAnsi("BT /F1 10 Tf 0 0 Td (Base INSS     0,00) Tj ET");

      const resultado = await ofuscado(doc, String.raw`/(Base INSS) +[\d.,]+/`);

      expect(textoWinAnsi(resultado)).toMatch(/^Base INSS {5}\d,\d\d$/);
      valores.add(textoWinAnsi(resultado).slice(-4));
    }
    expect(valores.size).toBeGreaterThan(1);
  });

  it("embaralha a palavra acentuada inteira, trocando os acentos por letras sem acento", async () => {
    for (let vez = 0; vez < 20; vez++) {
      const doc = await pdfComWinAnsi("BT /F1 10 Tf 0 0 Td (Período DESCRIÇÃO) Tj ET");

      const resultado = await ofuscado(doc, "per odo descri o");

      expect(textoWinAnsi(resultado)).toMatch(/^[A-Z][a-z]* [A-Z]+$/);
      expect(textoWinAnsi(resultado)).toHaveLength(17);
    }
  });
});

/**
 * Uma página como as dos comprovantes do BNDES: Helvetica WinAnsi não embutida (com as larguras de verdade), cada campo
 * num BT … Td (…) Tj ET próprio.
 */
async function comprovante(campos: readonly (readonly [number, number, string])[]): Promise<{ doc: PDFDocument; larguras: number[] }> {
  const doc = await PDFDocument.create();
  const helvetica = await doc.embedFont(StandardFonts.Helvetica);
  const caracteres = new TextDecoder("windows-1252").decode(Uint8Array.from({ length: 256 }, (_, i) => i));
  const larguras = Array.from(caracteres, c => {
    try {
      return helvetica.widthOfTextAtSize(c, 1000);
    } catch {
      return 0;
    }
  });
  const fonte = doc.context.register(doc.context.obj({
    Type: "Font", Subtype: "Type1", BaseFont: "Helvetica", Encoding: "WinAnsiEncoding", FirstChar: 0, Widths: larguras,
  }));
  const pagina = doc.addPage();
  pagina.node.set(PDFName.of("Resources"), doc.context.obj({ Font: { F1: fonte } }));
  // fora do ASCII, o código WinAnsi em octal
  const latin1 = (texto: string) => Array.from(texto, c => /[\x20-\x7e]/.test(c) ? c : `\\${caracteres.indexOf(c).toString(8)}`).join("");
  const fluxo = campos.map(([x, y, texto]) => `BT /F1 10 Tf ${x} ${y} Td (${latin1(texto)}) Tj ET`).join("\n");
  pagina.node.set(PDFName.of("Contents"), doc.context.register(doc.context.flateStream(fluxo)));
  doc.setCreationDate(new Date("2026-11-03T10:20:30Z"));
  return { doc, larguras };
}

/** Cada campo da página: onde começa, onde termina e o texto (WinAnsi). */
function campos(doc: PDFDocument, larguras: readonly number[]): { x: number; fim: number; texto: string }[] {
  const lista: { x: number; fim: number; texto: string }[] = [];
  let linha = 0;
  let x = 0;
  const pilha: number[] = [];
  for (const token of tokeniza(Uint8Array.from(conteudo(doc), c => c.charCodeAt(0)))) {
    if (token.tipo === "numero") pilha.push(token.valor);
    if (token.tipo === "string") {
      const texto = new TextDecoder("windows-1252").decode(token.bytes);
      const largura = Array.from(token.bytes).reduce((total, b) => total + (larguras[b] ?? 0) / 100, 0);
      lista.push({ x, fim: x + largura, texto });
      x += largura;
    }
    if (token.tipo !== "operador") continue;
    if (token.valor === "BT") linha = 0;
    if (token.valor === "Td") {
      linha += pilha.at(-2) ?? 0;
      x = linha;
    }
    pilha.length = 0;
  }
  return lista;
}

describe("MotorOfuscadora, auditoria", () => {
  const NOME = "FULANO BELTRANO DE TAL";
  const CAMPOS: readonly (readonly [number, number, string])[] = [
    ...Array.from({ length: 11 }, (_, i) => [50, 800 - i * 20, "Nome:"] as const),
    ...Array.from({ length: 11 }, (_, i) => [100, 800 - i * 20, NOME] as const),
    [50, 560, "Banco:"], [100, 560, "Banco do Brasil S.A."],
    [50, 540, "Líquido:"], [100, 540, "12.345,67"],
    [50, 520, "Matrícula:"], [100, 520, "123456-7"],
  ];
  const PRESERVADAS = new Preservadas("nome banco líquido matrícula do de");
  // só para texto ASCII
  const larguraDe = (texto: string, larguras: readonly number[]) =>
    Array.from(texto, c => larguras[c.charCodeAt(0)] ?? 0).reduce((a, b) => a + b, 0) / 100;

  async function auditado(falsos = new Falsos()) {
    const { doc, larguras } = await comprovante(CAMPOS);
    const arquivo = new File([new Uint8Array(await doc.save())], "contracheque.pdf");
    const ofuscadora = await MotorOfuscadora.de(arquivo, falsos);
    ofuscadora.config = { preservadas: PRESERVADAS };
    const resultado = await abre(await ofuscadora.resultadoOfuscado());
    return { resultado, larguras, lista: campos(resultado, larguras) };
  }

  it("não deixa nenhuma palavra original fora da whitelist, em lugar nenhum do arquivo", async () => {
    const { resultado } = await auditado();

    const tudo = todoTexto(resultado);
    for (const palavra of ["FULANO", "BELTRANO", "Brasil", "12.345,67", "123456"]) expect(tudo).not.toContain(palavra);
    for (const rotulo of ["Nome:", "Banco:", "Matrícula:"]) expect(textoWinAnsi(resultado)).toContain(rotulo);
  });

  it("dá o mesmo falso ao nome nas 11 vezes", async () => {
    const { lista } = await auditado();

    const nomes = new Set(lista.filter(c => c.x === 100 && c.texto !== "").slice(0, 11).map(c => c.texto));
    expect(nomes.size).toBe(1);
  });

  it("não deixa a largura do nome presa à original", async () => {
    let perto = 0;
    const larguras = new Set<number>();
    const vezes = 40;
    for (let vez = 0; vez < vezes; vez++) {
      const { lista, larguras: daFonte } = await auditado();

      const fim = lista.find(c => c.x === 100)?.fim ?? 0;
      const original = larguraDe(NOME, daFonte);
      if (Math.abs(fim - 100 - original) <= 0.02 * original) perto++;
      larguras.add(Math.round(fim * 10));
    }
    // casada a 2%, a largura ficava perto em todas. Sem casar, só o total de letras a segura: em maiúsculas da
    // Helvetica, umas 4 em 10 caem perto por acaso.
    expect(perto).toBeLessThan(vezes * 0.8);
    expect(larguras.size).toBeGreaterThan(vezes / 4);
  });

  it("varia o tamanho das palavras do nome", async () => {
    const formas = new Set<string>();
    for (let vez = 0; vez < 30; vez++) {
      const { lista } = await auditado();

      formas.add((lista.find(c => c.x === 100)?.texto ?? "").split(" ").map(p => p.length).join("+"));
    }
    expect(formas.size).toBeGreaterThan(1);
  });

  it("não deixa palavra da whitelist dentro de um dado", async () => {
    const { lista } = await auditado();

    const banco = lista.find(c => c.x === 100 && /\S \S/.test(c.texto) && c.texto.endsWith("."));
    expect(banco?.texto).toMatch(/^\w+ \w+ \w+ \w\.\w\.$/);
    expect(banco?.texto).not.toMatch(/ do /);
    expect(lista.find(c => c.x === 100)?.texto).not.toMatch(/ DE /);
  });

  it("troca a data de criação", async () => {
    const { resultado } = await auditado();

    expect(resultado.getCreationDate()?.getTime()).not.toBe(Date.UTC(2026, 10, 3, 10, 20, 30));
  });
});
