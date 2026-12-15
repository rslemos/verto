import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Fonte } from "./fonte";
import type { Escolhas } from "./texto";
import type { EstadoTexto } from "./texto";
import type { StringToken } from "./texto";
import { exibe } from "./texto";

// um byte por código; cada código tem de largura o próprio valor × 10 (milésimos)
const fonte: Fonte = {
  bytesPorCodigo: 1,
  caractere: codigo => String.fromCharCode(codigo),
  largura: codigo => codigo * 10,
  codigo: caractere => caractere.charCodeAt(0),
  tem: () => true,
};
const estado: EstadoTexto = { fonte, tamanho: 10, escala: 1, espacamento: 0 };

function string(codigos: readonly number[]): StringToken {
  return { tipo: "string", hex: true, bytes: Uint8Array.from(codigos), inicio: 0, fim: 10 };
}

const hex = (bytes: Uint8Array) => new TextDecoder().decode(bytes);

describe("exibe", () => {
  it("troca um glifo por vários e mede o avanço pelos novos", () => {
    const token = string([1, 2]);
    const escolhas: Escolhas = new Map([[token, [undefined, [3, 4]]]]);

    const { trocas, avancoOriginal, avancoNovo } = exibe([token], estado, escolhas);

    expect(trocas.map(t => hex(t.novo))).toEqual(["<010304>"]);
    expect(avancoOriginal).toBeCloseTo(0.3, 5);
    expect(avancoNovo).toBeCloseTo(0.8, 5);
  });

  it("tira o glifo que vira nenhum", () => {
    const token = string([1, 2]);
    const escolhas: Escolhas = new Map([[token, [[], undefined]]]);

    const { trocas, avancoNovo } = exibe([token], estado, escolhas);

    expect(trocas.map(t => hex(t.novo))).toEqual(["<02>"]);
    expect(avancoNovo).toBeCloseTo(0.2, 5);
  });
});
