import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Texto } from "../pdf/pdf";
import { fracaoDeRotulos } from "./caixa";

function texto(texto: string, x: number, y: number): Texto {
  return { texto, pagina: 1, x, y, largura: 20, altura: 10 };
}

const ROTULOS = [
  { texto: "Nome", caixa: [0, 0, 100, 50] },
  { texto: "Total", caixa: [0, 100, 100, 150] },
] as const;

describe("fracaoDeRotulos", () => {
  it("é 1 quando todo rótulo está na sua caixa", () => {
    expect(fracaoDeRotulos([texto("Nome", 10, 10), texto("Total", 10, 110)], ROTULOS)).toBe(1);
  });

  it("não conta o rótulo que está na caixa de outro", () => {
    expect(fracaoDeRotulos([texto("Nome", 10, 10), texto("Total", 10, 10)], ROTULOS)).toBe(0.5);
  });

  it("não conta o rótulo escrito de outro jeito", () => {
    expect(fracaoDeRotulos([texto("nome", 10, 10), texto("Total:", 10, 110)], ROTULOS)).toBe(0);
  });

  it("conta o texto que sai da caixa mas tem o centro dentro", () => {
    expect(fracaoDeRotulos([texto("Nome", 90, 45), texto("Total", 10, 110)], ROTULOS)).toBe(1);
  });
});
