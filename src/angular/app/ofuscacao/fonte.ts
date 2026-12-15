import { decodePDFRawStream } from "pdf-lib";
import { PDFArray } from "pdf-lib";
import { PDFDict } from "pdf-lib";
import { PDFName } from "pdf-lib";
import { PDFNumber } from "pdf-lib";
import { PDFRawStream } from "pdf-lib";
import type { Faixa } from "./embaralha";
import { faixaDe } from "./embaralha";
import { leToUnicode } from "./to-unicode";

/** O que a ofuscação precisa saber de uma fonte: o caractere de cada código, a largura e o código de cada caractere. */
export interface Fonte {
  readonly bytesPorCodigo: 1 | 2;
  caractere(codigo: number): string | undefined;
  /** Em milésimos do tamanho da fonte, como o PDF guarda. */
  largura(codigo: number): number;
  /**
   * O código que desenha o caractere. Se a fonte (subconjunto embutido) não o tem, um substituto fixo da mesma faixa,
   * para o mesmo falso sair igual em toda parte; dígito que não é zero não vira zero. Sem substituto, nada.
   */
  codigo(caractere: string): number | undefined;
  /** Se a fonte desenha o próprio caractere, sem substituto. */
  tem(caractere: string): boolean;
}

/** Melhor recusar do que entregar um PDF com texto que não deu para embaralhar. */
export class FonteNaoSuportada extends Error {
  constructor(motivo: string) {
    super(`Fonte não suportada na ofuscação: ${motivo}`);
    this.name = "FonteNaoSuportada";
  }
}

const nome = (texto: string) => PDFName.of(texto);

function numero(dict: PDFDict, chave: string, padrao: number): number {
  return dict.lookupMaybe(nome(chave), PDFNumber)?.asNumber() ?? padrao;
}

function numeros(array: PDFArray): number[] {
  return array.asArray().map((_, i) => array.lookup(i, PDFNumber).asNumber());
}

function streamTexto(dict: PDFDict, chave: string): string | undefined {
  const stream = dict.context.lookup(dict.get(nome(chave)));
  if (!(stream instanceof PDFRawStream)) return undefined;
  return String.fromCharCode(...decodePDFRawStream(stream).decode());
}

/** O array W das fontes CID: `c [w1 w2 …]` ou `c1 c2 w` (PDF 32000-1, 9.7.4.3). */
function larguraCid(w: PDFArray | undefined): Map<number, number> {
  const larguras = new Map<number, number>();
  if (!w) return larguras;
  let i = 0;
  while (i < w.size()) {
    const primeiro = w.lookup(i, PDFNumber).asNumber();
    const seguinte = w.lookup(i + 1);
    if (seguinte instanceof PDFArray) {
      numeros(seguinte).forEach((largura, k) => larguras.set(primeiro + k, largura));
      i += 2;
    } else {
      const ultimo = w.lookup(i + 1, PDFNumber).asNumber();
      const largura = w.lookup(i + 2, PDFNumber).asNumber();
      for (let cid = primeiro; cid <= ultimo; cid++) larguras.set(cid, largura);
      i += 3;
    }
  }
  return larguras;
}

function monta(
  bytesPorCodigo: 1 | 2,
  caracteres: Map<number, string>,
  largura: (codigo: number) => number,
  trocaveis: Map<number, string> = caracteres,
): Fonte {
  const porFaixa = new Map<Faixa, number[]>();
  for (const [codigo, caractere] of trocaveis) {
    const faixa = faixaDe(caractere);
    if (faixa) porFaixa.set(faixa, [...(porFaixa.get(faixa) ?? []), codigo]);
  }
  const porCaractere = new Map<string, number>();
  for (const [codigo, caractere] of caracteres) if (!porCaractere.has(caractere)) porCaractere.set(caractere, codigo);
  const candidatos = (faixa: Faixa) => porFaixa.get(faixa) ?? [];
  const substituto = (caractere: string) => {
    const faixa = faixaDe(caractere);
    const opcoes = faixa ? candidatos(faixa).filter(c => caractere === "0" || caracteres.get(c) !== "0") : [];
    return opcoes[(caractere.codePointAt(0) ?? 0) % opcoes.length];
  };
  return {
    bytesPorCodigo,
    caractere: codigo => caracteres.get(codigo),
    largura,
    codigo: caractere => porCaractere.get(caractere) ?? substituto(caractere),
    tem: caractere => porCaractere.has(caractere),
  };
}

function type0(dict: PDFDict): Fonte {
  const encoding = dict.lookupMaybe(nome("Encoding"), PDFName)?.asString();
  if (encoding !== "/Identity-H" && encoding !== "/Identity-V")
    throw new FonteNaoSuportada(`Type0 com Encoding ${encoding ?? "embutido"}`);
  const cmap = streamTexto(dict, "ToUnicode");
  if (cmap === undefined) throw new FonteNaoSuportada("Type0 sem ToUnicode");

  const descendente = dict.lookup(nome("DescendantFonts"), PDFArray).lookup(0, PDFDict);
  const padrao = numero(descendente, "DW", 1000);
  const larguras = larguraCid(descendente.lookupMaybe(nome("W"), PDFArray));
  // Identity: o código é o próprio CID
  return monta(2, leToUnicode(cmap), cid => larguras.get(cid) ?? padrao);
}

// O que cada codificação nomeada põe em cada código (PDF 32000-1, anexo D), no nome que o TextDecoder conhece.
const DECODIFICADORES: Readonly<Partial<Record<string, string>>> = {
  "/WinAnsiEncoding": "windows-1252",
  "/MacRomanEncoding": "macintosh",
};

/**
 * Fonte simples sem ToUnicode: o caractere vem da codificação nomeada. Nas outras (a padrão, a embutida), só dígitos e
 * letras ASCII têm o próprio código.
 */
function caracteresDaCodificacao(codificacao: string | undefined): Map<number, string> {
  const decodificador = codificacao === undefined ? undefined : DECODIFICADORES[codificacao];
  const codigos = Array.from({ length: 0x100 }, (_, codigo) => codigo);
  if (decodificador === undefined)
    return ascii(new Map(codigos.map(codigo => [codigo, String.fromCharCode(codigo)])));
  // codificações de um byte: o n-ésimo caractere é o do código n
  const texto = new TextDecoder(decodificador).decode(Uint8Array.from(codigos));
  return new Map(codigos.map(codigo => [codigo, texto.charAt(codigo)]));
}

/**
 * Só letras e dígitos ASCII servem de substituto: com os acentos da codificação inteira (ÿ, š, ð…), mais da metade
 * dos substitutos sairia acentuada.
 */
function ascii(caracteres: Map<number, string>): Map<number, string> {
  return new Map([...caracteres].filter(([, c]) => /^[0-9A-Za-z]$/.test(c)));
}

function simples(dict: PDFDict): Fonte {
  const widths = dict.lookupMaybe(nome("Widths"), PDFArray);
  if (!widths) throw new FonteNaoSuportada("fonte simples sem Widths (padrão do PDF, como Helvetica)");
  const encoding = dict.get(nome("Encoding"));
  const cmap = streamTexto(dict, "ToUnicode");
  if (cmap === undefined && encoding !== undefined && !(dict.context.lookup(encoding) instanceof PDFName))
    throw new FonteNaoSuportada("fonte simples com Differences e sem ToUnicode");

  const primeiro = numero(dict, "FirstChar", 0);
  const larguras = numeros(widths);
  const descritor = dict.lookupMaybe(nome("FontDescriptor"), PDFDict);
  const faltando = descritor ? numero(descritor, "MissingWidth", 0) : 0;
  const largura = (codigo: number) => larguras[codigo - primeiro] ?? faltando;
  if (cmap !== undefined) return monta(1, leToUnicode(cmap), largura);
  const caracteres = caracteresDaCodificacao(dict.lookupMaybe(nome("Encoding"), PDFName)?.asString());
  return monta(1, caracteres, largura, ascii(caracteres));
}

export function leFonte(dict: PDFDict): Fonte {
  const subtipo = dict.lookupMaybe(nome("Subtype"), PDFName)?.asString();
  switch (subtipo) {
    case "/Type0": return type0(dict);
    case "/Type1":
    case "/MMType1":
    case "/TrueType": return simples(dict);
    default: throw new FonteNaoSuportada(subtipo ?? "sem Subtype");
  }
}
