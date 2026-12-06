import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { embaralha } from "./embaralha";
import { embaralhaNome } from "./embaralha";

/** O formato de cada caractere: 9 para dígito, A para maiúscula, a para minúscula, o próprio caractere no resto. */
function formato(texto: string): string {
  return texto.replace(/\p{Nd}/gu, "9").replace(/\p{Lu}/gu, "A").replace(/\p{Ll}/gu, "a");
}

describe("embaralha", () => {
  it("troca cada dígito ou letra por outro da mesma faixa e mantém o resto", () => {
    const original = "Posição Consolidada_12345678900 (2026-11-03) R$ 1.234,56";

    const embaralhado = embaralha(original);

    expect(formato(embaralhado)).toBe(formato(original));
    expect(embaralhado).toMatch(/^[0-9A-Za-z_ ()\-$.,]*$/);
  });

  it("muda o conteúdo", () => {
    const original = "12345678900PosicaoConsolidada";

    expect(embaralha(original)).not.toBe(original);
  });
});

describe("embaralhaNome", () => {
  it("embaralha o nome e mantém a extensão", () => {
    const embaralhado = embaralhaNome("PosicaoConsolidada_12345678900_20261103.pdf");

    expect(embaralhado).toMatch(/^[A-Z][a-z]{6}[A-Z][a-z]{10}_\d{11}_\d{8}\.pdf$/);
  });

  it("embaralha tudo quando não há extensão", () => {
    expect(formato(embaralhaNome("Extrato2026"))).toBe("Aaaaaaa9999");
  });
});
