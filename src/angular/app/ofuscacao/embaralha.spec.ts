import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { autorFalso } from "./embaralha";
import { embaralha } from "./embaralha";
import { embaralhaNome } from "./embaralha";
import { embaralhaTexto } from "./embaralha";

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

  it("não põe zero à esquerda num número que não começava com zero", () => {
    for (let i = 0; i < 200; i++)
      expect(embaralha("9.876,54 / 7")).toMatch(/^[1-9]\.\d{3},\d{2} \/ [1-9]$/);
  });

  it("deixa trocar o zero à esquerda que já existia", () => {
    const primeiros = new Set(Array.from({ length: 200 }, () => embaralha("0123")[0]));

    expect(primeiros.size).toBeGreaterThan(1);
  });

  it("muda o conteúdo", () => {
    const original = "12345678900PosicaoConsolidada";

    expect(embaralha(original)).not.toBe(original);
  });
});

describe("embaralhaTexto", () => {
  it("passa até 2 letras de uma palavra para a vizinha, mantendo o total de letras", () => {
    const tamanhos = new Set<string>();
    for (let i = 0; i < 300; i++) {
      const falso = embaralhaTexto("Fulano Beltrano");
      expect(falso).toMatch(/^[A-Z][a-z]* [A-Z][a-z]*$/);
      tamanhos.add(falso.split(" ").map(p => p.length).join("+"));
    }
    expect([...tamanhos].sort()).toEqual(["4+10", "5+9", "6+8", "7+7", "8+6"]);
  });

  it("deixa cada palavra com pelo menos uma letra", () => {
    for (let i = 0; i < 100; i++) expect(embaralhaTexto("a de b")).toMatch(/^[a-z]+ [a-z]+ [a-z]+$/);
  });

  it("mantém a caixa de cada palavra, e a de tudo quando tudo é maiúsculo", () => {
    for (let i = 0; i < 50; i++) {
      expect(embaralhaTexto("Período DESCRIÇÃO de")).toMatch(/^[A-Z][a-z]* [A-Z]+ [a-z]+$/);
      expect(embaralhaTexto("JOSÉ E SILVA")).toMatch(/^[A-Z]+ [A-Z]+ [A-Z]+$/);
    }
  });

  it("não passa letras para palavra com dígito ou pontuação", () => {
    for (let i = 0; i < 50; i++) expect(formato(embaralhaTexto("Banco S.A. 1234"))).toBe("Aaaaa A.A. 9999");
  });
});

describe("autorFalso", () => {
  it("dá de 4 a 12 letras, com tamanho variado", () => {
    const autores = Array.from({ length: 200 }, autorFalso);

    for (const autor of autores) expect(autor).toMatch(/^[a-z]{4,12}$/);
    expect(new Set(autores.map(a => a.length)).size).toBeGreaterThan(5);
  });
});

describe("embaralhaNome", () => {
  it("embaralha o nome e mantém a extensão", () => {
    const embaralhado = embaralhaNome("PosicaoConsolidada_12345678900_20261103.pdf");

    expect(embaralhado).toMatch(/^[A-Z][a-z]{6}[A-Z][a-z]{10}_\d{11}_[1-9]\d{7}\.pdf$/);
  });

  it("embaralha tudo quando não há extensão", () => {
    expect(formato(embaralhaNome("Extrato2026"))).toBe("Aaaaaaa9999");
  });
});
