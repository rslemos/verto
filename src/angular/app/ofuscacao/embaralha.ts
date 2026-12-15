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

/** Uma palavra só de letras, com a caixa dada: maiúsculas, só a primeira maiúscula, ou minúsculas. */
function letras(quantas: number, caixa: "maiusculas" | "primeira" | "minusculas"): string {
  const molde = caixa === "maiusculas" ? "A".repeat(quantas) : caixa === "primeira" ? "A" + "a".repeat(quantas - 1) : "a".repeat(quantas);
  return embaralha(molde);
}

/**
 * Embaralha o texto, e entre duas palavras só de letras passa de 0 a 2 letras de uma para a outra (cada palavra fica
 * com pelo menos uma): a quantidade de letras de cada palavra não confirma um nome. A caixa de cada palavra fica.
 */
export function embaralhaTexto(texto: string): string {
  const partes = texto.split(/(\s+)/u);
  const soLetras = (parte: string) => /^\p{L}+$/u.test(parte);
  const tudoMaiusculo = !/\p{Ll}/u.test(texto);
  const tamanhos = partes.map(parte => Array.from(parte).length);
  for (let i = 0; i + 2 < partes.length; i += 2) {
    if (!soLetras(partes[i] ?? "") || !soLetras(partes[i + 2] ?? "")) continue;
    const antes = tamanhos[i] ?? 1;
    const depois = tamanhos[i + 2] ?? 1;
    // positivo: letras passam da palavra de antes para a de depois
    const passam = Math.max(1 - depois, Math.min(antes - 1, sorteia([-2, -1, 0, 1, 2]) ?? 0));
    tamanhos[i] = antes - passam;
    tamanhos[i + 2] = depois + passam;
  }
  return partes.map((parte, i) => {
    if (i % 2 === 1 || !soLetras(parte)) return i % 2 === 1 ? parte : embaralha(parte);
    const caixa = tudoMaiusculo || /^\p{Lu}{2,}$/u.test(parte) ? "maiusculas" : /^\p{Lu}/u.test(parte) ? "primeira" : "minusculas";
    return letras(tamanhos[i] ?? 1, caixa);
  }).join("");
}

/** Um autor falso: de 4 a 12 letras minúsculas. O tamanho do original (um login, um nome) não fica. */
export function autorFalso(): string {
  return embaralha("a".repeat(4 + (sorteia(Array.from({ length: 9 }, (_, i) => i)) ?? 0)));
}

/** Embaralha o nome, mantendo a extensão. */
export function embaralhaNome(nome: string): string {
  const ponto = nome.lastIndexOf(".");
  if (ponto <= 0) return embaralha(nome);
  return embaralha(nome.slice(0, ponto)) + nome.slice(ponto);
}
