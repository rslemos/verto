/** Forma de comparar palavras da whitelist: sem diferença de maiúsculas e sem pontuação ("Saldo:" = "saldo"). */
export function normaliza(palavra: string): string {
  return palavra.toLocaleLowerCase("pt-BR").replace(/[^\p{L}\p{N}]/gu, "");
}

/** As palavras do texto, prontas para comparar. Palavra só de pontuação não conta. */
function palavras(texto: string): string[] {
  return texto.split(/\s+/u).map(normaliza).filter(p => p !== "");
}

// um item da lista. Como no shell, o # só abre comentário no começo de um item; colado numa palavra (C#) ou dentro
// das aspas, é um caractere qualquer.
const ITEM = new RegExp([
  String.raw`"([^"]*)"`, // "frase entre aspas"
  String.raw`(?<=^|\s)#.*`, // comentário
  String.raw`(\S+)`, // palavra solta
].join("|"), "gu");

/**
 * A whitelist: os rótulos do documento que passam sem ofuscar. É escrita como itens separados por espaço:
 * - palavra: o trecho passa se todas as palavras dele estão na lista. Assim "Data de Crédito" passa, mas "Banco do
 *   Brasil" não: o "do" no meio de um dado mostraria a forma do dado;
 * - "frase entre aspas": o trecho passa se é a frase inteira;
 * - # comentário, até o fim da linha: para explicar de onde vem um item.
 */
export class Preservadas {
  private readonly palavras = new Set<string>();
  private readonly frases = new Set<string>();

  constructor(texto: string) {
    for (const [, frase, palavra] of texto.matchAll(ITEM)) {
      if (frase !== undefined) this.frases.add(palavras(frase).join(" "));
      else if (palavra !== undefined) palavras(palavra).forEach(p => this.palavras.add(p));
    }
  }

  /** Se o trecho passa sem ofuscar. */
  preserva(trecho: string): boolean {
    const comparaveis = palavras(trecho);
    return comparaveis.length > 0
      && (this.frases.has(comparaveis.join(" ")) || comparaveis.every(p => this.palavras.has(p)));
  }
}
