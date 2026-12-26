import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { subsetSums } from "./subset-sum";
import { Vector } from "./vector";

function solucao(items: { readonly [nome: string]: readonly bigint[] }, target: readonly bigint[]): Set<string> | undefined {
  const vetores = new Map(Object.entries(items).map(([nome, v]) => [nome, Vector.of(v)]));
  const primeira = subsetSums(vetores, Vector.of(target)).next();
  return primeira.done ? undefined : new Set(primeira.value);
}

describe("subsetSums", () => {
  it("não passa do máximo de itens", () => {
    const vetores = new Map(Object.entries({ a: [1n], b: [-1n], c: [2n], d: [-2n], e: [1n] }).map(([n, v]) => [n, Vector.of(v)]));

    const solucoes = [...subsetSums(vetores, Vector.of([0n]), { maxTerms: 2 })].map(s => [...s].sort().join(" + "));

    expect(solucoes.sort()).toEqual(["", "a + b", "b + e", "c + d"]);
  });

  it("não dá solução que contém um grupo proibido inteiro", () => {
    const vetores = new Map(Object.entries({ a: [1n], b: [-1n], c: [2n] }).map(([n, v]) => [n, Vector.of(v)]));

    const solucoes = [...subsetSums(vetores, Vector.of([2n]), { forbidden: [["a", "b"]] })].map(s => [...s].sort().join(" + "));

    expect(solucoes).toEqual(["c"]);
  });

  it("para no máximo de nós, e diz que não foi até o fim", () => {
    const vetores = new Map(Array.from({ length: 20 }, (_, i) => [`x${i}`, Vector.of([1n])]));
    const busca = subsetSums(vetores, Vector.of([10n]), { maxNodes: 100 });

    let fim = busca.next();
    while (!fim.done) fim = busca.next();

    expect(fim.value).toBe(false);
  });

  it("diz que foi até o fim, sem máximo de nós", () => {
    const vetores = new Map(Object.entries({ a: [1n], b: [2n] }).map(([n, v]) => [n, Vector.of(v)]));
    const busca = subsetSums(vetores, Vector.of([3n]));

    let fim = busca.next();
    while (!fim.done) fim = busca.next();

    expect(fim.value).toBe(true);
  });

  it("dá todas as soluções, cada uma uma vez", () => {
    const vetores = new Map(Object.entries({ a: [1n, 1n], b: [1n, 1n], c: [2n, 2n] }).map(([n, v]) => [n, Vector.of(v)]));

    const solucoes = [...subsetSums(vetores, Vector.of([2n, 2n]))].map(s => [...s].sort().join(" + "));

    expect(solucoes.sort()).toEqual(["a + b", "c"]);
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
});
