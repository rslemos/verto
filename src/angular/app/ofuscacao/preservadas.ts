/** Forma de comparar palavras da whitelist: sem diferença de maiúsculas e sem pontuação ("Saldo:" = "saldo"). */
export function normaliza(palavra: string): string {
  return palavra.toLocaleLowerCase("pt-BR").replace(/[^\p{L}\p{N}]/gu, "");
}

/** As palavras que passam sem ofuscar, escritas separadas por espaço. */
export function lePreservadas(texto: string): ReadonlySet<string> {
  return new Set(texto.split(/\s+/).map(normaliza).filter(p => p !== ""));
}
