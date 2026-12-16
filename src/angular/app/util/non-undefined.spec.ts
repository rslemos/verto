import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { nonUndefined } from "./non-undefined";

describe("nonUndefined", () => {
  it("dá o próprio valor, mesmo quando é zero, vazio ou null", () => {
    expect([0, 0n, "", false, null].map(valor => nonUndefined(valor))).toEqual([0, 0n, "", false, null]);
  });

  it("recusa undefined, com uma mensagem padrão", () => {
    expect(() => nonUndefined(undefined)).toThrow("Valor inesperado: undefined");
  });

  it("usa a mensagem de quem chama", () => {
    expect(() => nonUndefined(undefined, "Sem piso")).toThrow("Sem piso");
  });

  it("só monta a mensagem dada como função quando o valor falta", () => {
    let montadas = 0;
    const mensagem = () => `Sem piso para o item ${++montadas}`;
    nonUndefined(1, mensagem);
    expect(montadas).toBe(0);
    expect(() => nonUndefined(undefined, mensagem)).toThrow("Sem piso para o item 1");
  });
});
