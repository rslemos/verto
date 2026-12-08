import { normaliza } from "./preservadas";

export type Faixa = "digito" | "maiuscula" | "minuscula";

const TROCAS: Record<Faixa, readonly string[]> = {
  digito: Array.from("0123456789"),
  maiuscula: Array.from("ABCDEFGHIJKLMNOPQRSTUVWXYZ"),
  minuscula: Array.from("abcdefghijklmnopqrstuvwxyz"),
};

/** A faixa de um caractere, ou nada se ele não é dígito nem letra (pontuação, espaço): esses ficam como estão. */
export function faixaDe(c: string): Faixa | undefined {
  if (/^\p{Nd}$/u.test(c)) return "digito";
  if (/^\p{Lu}$/u.test(c)) return "maiuscula";
  if (/^\p{Ll}$/u.test(c)) return "minuscula";
  return undefined;
}

export function sorteia<T>(opcoes: readonly T[]): T | undefined {
  const [n = 0] = crypto.getRandomValues(new Uint32Array(1));
  return opcoes[n % opcoes.length];
}

/** Começo de número: dígito que não vem depois de outro dígito, nem de um separador (`1.034`, `12,05`) depois de dígito. */
function comecaNumero(caracteres: readonly string[], i: number): boolean {
  const antes = caracteres[i - 1] ?? "";
  if (faixaDe(antes) === "digito") return false;
  return !(/[.,]/.test(antes) && faixaDe(caracteres[i - 2] ?? "") === "digito");
}

/**
 * O caractere `i` não pode virar zero: começa um número e não era zero. Um campo que nunca começa com zero mudaria de
 * natureza.
 */
export function semZeroAEsquerda(caracteres: readonly string[], i: number): boolean {
  const c = caracteres[i] ?? "";
  return faixaDe(c) === "digito" && c !== "0" && comecaNumero(caracteres, i);
}

/**
 * Troca cada dígito ou letra por outro aleatório da mesma faixa; o resto (pontuação, espaço) fica. Número mantém a
 * quantidade de dígitos e não ganha zero à esquerda.
 */
export function embaralha(texto: string): string {
  const caracteres = Array.from(texto);
  return caracteres.map((c, i) => {
    const faixa = faixaDe(c);
    if (!faixa) return c;
    const opcoes = semZeroAEsquerda(caracteres, i) ? TROCAS.digito.filter(d => d !== "0") : TROCAS[faixa];
    return sorteia(opcoes) ?? c;
  }).join("");
}

/** Embaralha palavra por palavra, deixando como estão as da whitelist (já normalizadas). */
export function embaralhaPreservando(texto: string, preservadas: ReadonlySet<string>): string {
  return texto.split(/(\s+)/).map(parte => preservadas.has(normaliza(parte)) ? parte : embaralha(parte)).join("");
}

/** Embaralha o nome, mantendo a extensão. */
export function embaralhaNome(nome: string): string {
  const ponto = nome.lastIndexOf(".");
  if (ponto <= 0) return embaralha(nome);
  return embaralha(nome.slice(0, ponto)) + nome.slice(ponto);
}
