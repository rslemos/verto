/** Forma de comparar palavras da whitelist: sem diferença de maiúsculas e sem pontuação ("Saldo:" = "saldo"). */
export function normaliza(palavra: string): string {
  return palavra.toLocaleLowerCase("pt-BR").replace(/[^\p{L}\p{N}]/gu, "");
}

/** As palavras que passam sem ofuscar, escritas separadas por espaço. */
export function lePreservadas(texto: string): ReadonlySet<string> {
  return new Set(texto.split(/\s+/).map(normaliza).filter(p => p !== ""));
}

/**
 * Um trecho passa sem ofuscar só se todas as palavras dele estão na whitelist. Palavra só de pontuação não conta. Assim
 * "Data de Crédito" passa, mas "Banco do Brasil" não: o "do" no meio de um dado mostraria a forma do dado.
 */
export function preservaTrecho(palavras: readonly string[], preservadas: ReadonlySet<string>): boolean {
  const comparaveis = palavras.map(normaliza).filter(p => p !== "");
  return comparaveis.length > 0 && comparaveis.every(p => preservadas.has(p));
}
