const DIGITOS = "0123456789";
const FAIXAS = [
  { classe: /\p{Nd}/u, troca: DIGITOS },
  { classe: /\p{Lu}/u, troca: "ABCDEFGHIJKLMNOPQRSTUVWXYZ" },
  { classe: /\p{Ll}/u, troca: "abcdefghijklmnopqrstuvwxyz" },
] as const;

function sorteia(opcoes: string): string {
  const [n = 0] = crypto.getRandomValues(new Uint32Array(1));
  return opcoes[n % opcoes.length] ?? "";
}

/** Começo de número: dígito que não vem depois de outro dígito, nem de um separador (`1.034`, `12,05`) depois de dígito. */
function comecaNumero(caracteres: readonly string[], i: number): boolean {
  const antes = caracteres[i - 1] ?? "";
  if (/\p{Nd}/u.test(antes)) return false;
  return !(/[.,]/.test(antes) && /\p{Nd}/u.test(caracteres[i - 2] ?? ""));
}

/**
 * Troca cada dígito ou letra por outro aleatório da mesma faixa; o resto (pontuação, espaço) fica. Número mantém a
 * quantidade de dígitos e não ganha zero à esquerda: um campo que nunca começa com zero mudaria de natureza.
 */
export function embaralha(texto: string): string {
  const caracteres = Array.from(texto);
  return caracteres.map((c, i) => {
    const faixa = FAIXAS.find(f => f.classe.test(c));
    if (!faixa) return c;
    if (faixa.troca === DIGITOS && c !== "0" && comecaNumero(caracteres, i)) return sorteia("123456789");
    return sorteia(faixa.troca);
  }).join("");
}

/** Embaralha o nome, mantendo a extensão. */
export function embaralhaNome(nome: string): string {
  const ponto = nome.lastIndexOf(".");
  if (ponto <= 0) return embaralha(nome);
  return embaralha(nome.slice(0, ponto)) + nome.slice(ponto);
}
