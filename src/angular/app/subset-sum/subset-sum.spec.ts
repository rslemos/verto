import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { subsetSums } from "./subset-sum";

function solucao(items: { readonly [nome: string]: readonly bigint[] }, target: readonly bigint[]): Set<string> | undefined {
  const itens = new Map(Object.entries(items));
  const primeira = subsetSums(itens, target).next();
  return primeira.done ? undefined : new Set(primeira.value);
}

describe("subsetSums", () => {
  it("dá todas as soluções, cada uma uma vez", () => {
    const itens = new Map(Object.entries({ a: [1n, 1n], b: [1n, 1n], c: [2n, 2n] }));

    const solucoes = [...subsetSums(itens, [2n, 2n])].map(s => [...s].sort().join(" + "));

    expect(solucoes.sort()).toEqual(["a + b", "c"]);
  });

  it("não passa do máximo de itens", () => {
    const itens = new Map(Object.entries({ a: [1n], b: [-1n], c: [2n], d: [-2n], e: [1n] }));

    const solucoes = [...subsetSums(itens, [0n], { maxTerms: 2 })].map(s => [...s].sort().join(" + "));

    expect(solucoes.sort()).toEqual(["", "a + b", "b + e", "c + d"]);
  });

  it("não dá solução que contém um grupo proibido inteiro", () => {
    const itens = new Map(Object.entries({ a: [1n], b: [-1n], c: [2n] }));

    const solucoes = [...subsetSums(itens, [2n], { forbidden: [["a", "b"]] })].map(s => [...s].sort().join(" + "));

    expect(solucoes).toEqual(["c"]);
  });

  it("aceita parte de um grupo proibido", () => {
    const itens = new Map(Object.entries({ a: [1n], b: [1n], c: [1n] }));

    const solucoes = [...subsetSums(itens, [2n], { forbidden: [["c", "a", "b"], ["b", "c"]] })];

    expect(solucoes.map(s => [...s].sort().join(" + ")).sort()).toEqual(["a + b", "a + c"]);
  });

  it("acha os itens cuja soma dá o alvo em todas as coordenadas", () => {
    const items = { a: [1000n, 1100n], b: [300n, 0n], c: [50n, 70n] };

    expect(solucao(items, [1050n, 1170n])).toEqual(new Set(["a", "c"]));
  });

  it("aceita item negativo", () => {
    const items = { a: [1000n, 1100n], b: [-100n, -110n] };

    expect(solucao(items, [900n, 990n])).toEqual(new Set(["a", "b"]));
  });

  it("recusa o subconjunto que dá o alvo numa coordenada só", () => {
    const items = { a: [1000n, 1100n], b: [50n, 60n], c: [50n, 70n] };

    expect(solucao(items, [1050n, 1170n])).toEqual(new Set(["a", "c"]));
  });

  it("não acha nada quando nenhum subconjunto dá o alvo", () => {
    const items = { a: [1000n, 1100n], b: [300n, 0n] };

    expect(solucao(items, [1001n, 1100n])).toBeUndefined();
  });

  it("dá o alvo zero com o subconjunto vazio", () => {
    expect(solucao({ a: [1000n, 1100n] }, [0n, 0n])).toEqual(new Set());
  });

  it("deixa de fora o item zero", () => {
    const items = { zero: [0n, 0n], a: [1000n, 1100n] };

    expect(solucao(items, [1000n, 1100n])).toEqual(new Set(["a"]));
  });

  it("recusa valor grande demais para a conta exata", () => {
    const grande = BigInt(Number.MAX_SAFE_INTEGER);

    expect(() => solucao({ a: [grande] }, [1n])).toThrow(`Valor grande demais para a busca: ${grande}`);
    expect(() => solucao({ a: [1n] }, [-grande])).toThrow(`Valor grande demais para a busca: -${grande}`);
  });

  it("avisa quanto da busca já percorreu, de 0 a 1, sem voltar atrás", () => {
    const avisos: number[] = [];

    const solucoes = [...subsetSums(new Map([["a", [4n]], ["b", [2n]], ["c", [1n]]]), [3n], { onProgress: f => avisos.push(f) })];

    expect(solucoes).toEqual([["b", "c"]]);
    expect(avisos[0]).toBe(0);
    expect(avisos.at(-1)).toBe(1);
    expect(avisos).toEqual([...avisos].sort((a, b) => a - b));
    // o ramo com o "a", metade da árvore, não tem solução
    expect(avisos).toContain(0.5);
  });
});
