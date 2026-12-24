import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Texto } from "../pdf/pdf";
import { abaixoDoRotulo } from "./caixa";
import { foraDoRotulo } from "./caixa";
import { fracaoDeRotulos } from "./caixa";
import { linhasDaTabela } from "./caixa";
import { recorta } from "./caixa";
import { rotulosDaTabela } from "./caixa";
import { semRotulo } from "./caixa";
import type { TabelaFixa } from "./caixa";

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

  it("conta o rótulo escrito de qualquer um dos jeitos que ele aceita", () => {
    const variantes = [{ texto: ["Período Concedido", "Período(s) Concedido(s)"], caixa: [0, 0, 100, 50] }] as const;
    expect(fracaoDeRotulos([texto("Período Concedido", 10, 10)], variantes)).toBe(1);
    expect(fracaoDeRotulos([texto("Período(s) Concedido(s)", 10, 10)], variantes)).toBe(1);
    expect(fracaoDeRotulos([texto("Períodos Concedidos", 10, 10)], variantes)).toBe(0);
  });

  it("conta o texto que sai da caixa mas tem o centro dentro", () => {
    expect(fracaoDeRotulos([texto("Nome", 90, 45), texto("Total", 10, 110)], ROTULOS)).toBe(1);
  });
});

describe("abaixoDoRotulo", () => {
  const NOME = { texto: "Nome", caixa: [0, 0, 200, 30] } as const;

  it("dá o texto da linha abaixo do rótulo", () => {
    expect(abaixoDoRotulo([texto("Nome", 5, 2), texto("Fulano", 5, 15)], NOME)?.texto).toBe("Fulano");
  });

  it("dá o valor mesmo quando o rótulo está escrito de outro jeito", () => {
    expect(abaixoDoRotulo([texto("Nmoe", 5, 2), texto("Fulano", 5, 15)], NOME)?.texto).toBe("Fulano");
  });

  it("junta numa caixa só os pedaços do valor, na ordem de leitura", () => {
    const valor = abaixoDoRotulo([texto("Nome", 5, 2), texto("Silva", 60, 15), texto("Fulano", 5, 15)], NOME);
    expect(valor).toEqual({ texto: "Fulano Silva", pagina: 1, x: 5, y: 15, largura: 75, altura: 10 });
  });

  it("não dá valor quando só há o rótulo", () => {
    expect(abaixoDoRotulo([texto("Nome", 5, 2)], NOME)).toBeUndefined();
  });

  it("não dá valor de uma caixa vazia", () => {
    expect(abaixoDoRotulo([texto("Fulano", 5, 115)], NOME)).toBeUndefined();
  });
});

describe("foraDoRotulo", () => {
  const BASE = { texto: "Base FGTS", caixa: [0, 0, 200, 30] } as const;

  it("dá o valor abaixo do rótulo", () => {
    expect(foraDoRotulo([texto("Base FGTS", 5, 2), texto("1.234,56", 5, 15)], BASE)?.texto).toBe("1.234,56");
  });

  it("dá o valor ao lado do rótulo, na mesma linha", () => {
    expect(foraDoRotulo([texto("Base FGTS", 5, 2), texto("0,00", 120, 2)], BASE)?.texto).toBe("0,00");
  });

  it("não dá valor quando só há o rótulo", () => {
    expect(foraDoRotulo([texto("Base FGTS", 5, 2)], BASE)).toBeUndefined();
  });
});

describe("semRotulo", () => {
  it("dá todos os textos da caixa, juntos", () => {
    expect(semRotulo([texto("1.234,56", 5, 5), texto("-", 30, 5)], [0, 0, 100, 20])?.texto).toBe("1.234,56 -");
  });

  it("não dá valor de uma caixa vazia", () => {
    expect(semRotulo([texto("1.234,56", 5, 105)], [0, 0, 100, 20])).toBeUndefined();
  });
});

describe("recorta", () => {
  it("dá o pedaço do texto com a caixa proporcional aos caracteres", () => {
    const inteiro: Texto = { texto: "Outros: [X]", pagina: 2, x: 100, y: 50, largura: 110, altura: 10 };
    expect(recorta(inteiro, 9, 10)).toEqual({ texto: "X", pagina: 2, x: 190, y: 50, largura: 10, altura: 10 });
  });
});

describe("tabela fixa", () => {
  const TABELA: TabelaFixa<"codigo" | "valor"> = {
    colunas: {
      codigo: { rotulo: "Cód.", x0: 0, x1: 50 },
      valor: { rotulo: "Valor", x0: 50, x1: 150 },
    },
    cabecalho: { topo: 0, base: 20 },
    linhas: { topo: 20, altura: 15, quantidade: 3 },
  };

  it("dá o rótulo de cada coluna na caixa dela, dentro do cabeçalho", () => {
    expect(rotulosDaTabela(TABELA)).toEqual([
      { texto: "Cód.", caixa: [0, 0, 50, 20] },
      { texto: "Valor", caixa: [50, 0, 150, 20] },
    ]);
  });

  it("dá cada linha com o texto de cada coluna", () => {
    const linhas = linhasDaTabela([texto("A1", 5, 22), texto("10,00", 80, 22), texto("B2", 5, 37)], TABELA);
    expect(linhas.map(l => [l.codigo?.texto, l.valor?.texto])).toEqual([["A1", "10,00"], ["B2", undefined]]);
  });

  it("pula as linhas vazias, sem perder as de baixo", () => {
    const linhas = linhasDaTabela([texto("A1", 5, 22), texto("C3", 5, 52)], TABELA);
    expect(linhas.map(l => l.codigo?.texto)).toEqual(["A1", "C3"]);
  });

  it("não lê o cabeçalho nem o que está abaixo da última linha", () => {
    expect(linhasDaTabela([texto("Cód.", 5, 2), texto("Total", 5, 70)], TABELA)).toEqual([]);
  });
});
