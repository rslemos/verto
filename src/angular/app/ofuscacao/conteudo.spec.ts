import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { aplica } from "./conteudo";
import { escreveNumero } from "./conteudo";
import { escreveString } from "./conteudo";
import { tokeniza } from "./conteudo";

const bytes = (texto: string) => Uint8Array.from(texto, c => c.charCodeAt(0));
const texto = (dados: Uint8Array) => String.fromCharCode(...dados);

describe("tokeniza", () => {
  it("separa operadores, números, nomes e strings", () => {
    const tokens = tokeniza(bytes("BT /F1 9 Tf 1 0 0 -1 0 0 Tm 18 -348 Td <0012> Tj ET"));

    expect(tokens.map(t => t.tipo === "string" ? `str:${t.hex}` : `${t.tipo}:${t.valor}`)).toEqual([
      "operador:BT", "nome:/F1", "numero:9", "operador:Tf",
      "numero:1", "numero:0", "numero:0", "numero:-1", "numero:0", "numero:0", "operador:Tm",
      "numero:18", "numero:-348", "operador:Td", "str:true", "operador:Tj", "operador:ET",
    ]);
  });

  it("lê strings literais com escapes e parênteses aninhados", () => {
    const [string] = tokeniza(bytes("(a\\(b\\) (c) \\101\\n)"));

    expect(string?.tipo === "string" && texto(string.bytes)).toBe("a(b) (c) A\n");
  });

  it("lê strings hex, com espaço no meio e dígito faltando", () => {
    const [string] = tokeniza(bytes("<00 1 2>"));

    expect(string?.tipo === "string" && Array.from(string.bytes)).toEqual([0x00, 0x12]);
  });

  it("separa dicionário de string hex", () => {
    const tokens = tokeniza(bytes("/Span <</ActualText <0041>>> BDC"));

    expect(tokens.map(t => t.tipo === "string" ? "str" : t.valor)).toEqual(["/Span", "<<", "/ActualText", "str", ">>", "BDC"]);
  });

  it("pula os dados binários de imagem embutida", () => {
    const tokens = tokeniza(bytes("BI /W 1 /H 1 ID \x28\xff\x3c EI Q"));

    expect(tokens.filter(t => t.tipo === "operador").map(t => t.valor)).toEqual(["BI", "ID", "EI", "Q"]);
  });

  it("ignora comentários", () => {
    expect(tokeniza(bytes("% (nada)\nQ")).map(t => t.tipo)).toEqual(["operador"]);
  });
});

describe("aplica", () => {
  it("troca e insere bytes, mantendo o resto", () => {
    const dados = bytes("10 0 Td <0012> Tj");

    const saida = aplica(dados, [
      { inicio: 0, fim: 2, novo: bytes("7.5") },
      { inicio: 8, fim: 14, novo: bytes("<0034>") },
      { inicio: 0, fim: 0, novo: bytes("q ") },
    ]);

    expect(texto(saida)).toBe("q 7.5 0 Td <0034> Tj");
  });
});

describe("escreveString e escreveNumero", () => {
  it("mantém o formato da string original", () => {
    expect(texto(escreveString(bytes("\x00\x34"), true))).toBe("<0034>");
    expect(texto(escreveString(bytes("a(b)\\\n"), false))).toBe("(a\\(b\\)\\\\\\012)");
  });

  it("escreve números sem notação científica e sem zeros sobrando", () => {
    expect(texto(escreveNumero(7.25))).toBe("7.25");
    expect(texto(escreveNumero(1e-7))).toBe("0");
    expect(texto(escreveNumero(-3))).toBe("-3");
  });
});
