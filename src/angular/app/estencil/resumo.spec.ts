import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Texto } from "../pdf/pdf";
import { resumo } from "./resumo";
import { trechos } from "./resumo";

function texto(texto: string): Texto {
  return { texto, pagina: 1, x: 10, y: 20, largura: 30, altura: 9 };
}

describe("resumo", () => {
  it("troca cada texto lido só pelo texto", () => {
    expect(resumo({ nome: texto("Fulano") })).toEqual({ nome: "Fulano" });
  });

  it("dá null para o que não foi lido, sem sumir com a chave", () => {
    const resumido = resumo({ nome: undefined as Texto | undefined });
    expect(resumido).toEqual({ nome: null });
    expect(Object.keys(resumido)).toEqual(["nome"]);
  });

  it("resume as linhas de uma tabela em objetos simples", () => {
    const linhas = [{ codigo: texto("A1"), valor: texto("10,00") }, { codigo: texto("B2"), valor: undefined }];
    expect(resumo({ linhas })).toEqual({ linhas: [{ codigo: "A1", valor: "10,00" }, { codigo: "B2", valor: null }] });
  });

  it("deixa como está o que não é texto lido", () => {
    expect(resumo({ confianca: 0.5, grupo: { ativo: true } })).toEqual({ confianca: 0.5, grupo: { ativo: true } });
  });
});

describe("trechos", () => {
  it("junta os textos lidos de qualquer profundidade, sem o que não foi lido", () => {
    const nome = texto("Fulano");
    const a1 = texto("A1");
    const dez = texto("10,00");
    const extracao = { nome, linhas: [{ codigo: a1, valor: dez }, { codigo: undefined }], confianca: 0.5 };

    expect(trechos(extracao)).toEqual([nome, a1, dez]);
  });
});
