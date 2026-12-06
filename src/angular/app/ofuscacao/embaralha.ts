const FAIXAS = [
  { classe: /\p{Nd}/u, troca: "0123456789" },
  { classe: /\p{Lu}/u, troca: "ABCDEFGHIJKLMNOPQRSTUVWXYZ" },
  { classe: /\p{Ll}/u, troca: "abcdefghijklmnopqrstuvwxyz" },
] as const;

function sorteia(opcoes: string): string {
  const [n = 0] = crypto.getRandomValues(new Uint32Array(1));
  return opcoes[n % opcoes.length] ?? "";
}

/** Troca cada dígito ou letra por outro aleatório da mesma faixa; o resto (pontuação, espaço) fica. */
export function embaralha(texto: string): string {
  return Array.from(texto, c => {
    const faixa = FAIXAS.find(f => f.classe.test(c));
    return faixa ? sorteia(faixa.troca) : c;
  }).join("");
}

/** Embaralha o nome, mantendo a extensão. */
export function embaralhaNome(nome: string): string {
  const ponto = nome.lastIndexOf(".");
  if (ponto <= 0) return embaralha(nome);
  return embaralha(nome.slice(0, ponto)) + nome.slice(ponto);
}
