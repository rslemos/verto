import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { leToUnicode } from "./to-unicode";

describe("leToUnicode", () => {
  it("lê códigos avulsos do bfchar", () => {
    const mapa = leToUnicode(`
      2 beginbfchar
      <0003> <0020>
      <0011> <00E7>
      endbfchar`);

    expect([...mapa]).toEqual([[3, " "], [0x11, "ç"]]);
  });

  it("lê faixas do bfrange, somando ao destino", () => {
    const mapa = leToUnicode(`
      1 beginbfrange
      <0013> <0015> <0030>
      endbfrange`);

    expect([...mapa]).toEqual([[0x13, "0"], [0x14, "1"], [0x15, "2"]]);
  });

  it("lê faixas do bfrange com lista de destinos", () => {
    const mapa = leToUnicode(`
      1 beginbfrange
      <0020> <0021> [<0041> <FB01>]
      endbfrange`);

    expect([...mapa]).toEqual([[0x20, "A"], [0x21, "ﬁ"]]);
  });

  it("aceita destino com mais de um caractere", () => {
    const mapa = leToUnicode("beginbfchar <05> <00660069> endbfchar");

    expect(mapa.get(5)).toBe("fi");
  });
});
