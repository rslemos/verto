const minusculas = (texto: string) => texto.toLocaleLowerCase("pt-BR");

/** As palavras do texto, sem pontuação ("Saldo:" = "Saldo"). Palavra só de pontuação não conta. */
function palavras(texto: string): string[] {
  return texto.split(/\s+/u).map(p => p.replace(/[^\p{L}\p{N}]/gu, "")).filter(p => p !== "");
}

/**
 * Palavras ou frases: escrita com alguma maiúscula, só casa com as mesmas maiúsculas; escrita só em minúsculas, casa
 * sem diferença de maiúsculas.
 */
class Conjunto {
  private readonly sensiveis = new Set<string>();
  private readonly insensiveis = new Set<string>();

  adiciona(texto: string): void {
    (texto === minusculas(texto) ? this.insensiveis : this.sensiveis).add(texto);
  }

  tem(texto: string): boolean {
    return this.sensiveis.has(texto) || this.insensiveis.has(minusculas(texto));
  }
}

// um item da lista. Como no shell, o # só abre comentário no começo de um item; colado numa palavra (C#) ou dentro
// das aspas, é um caractere qualquer.
const ITEM = new RegExp([
  String.raw`"([^"]*)"`, // "frase entre aspas"
  String.raw`(?<=^|\s)#.*`, // comentário
  String.raw`(\S+)`, // palavra solta
].join("|"), "gu");

/**
 * A whitelist: os rótulos do documento que passam sem ofuscar. É escrita como itens separados por espaço, sempre
 * ignorando a pontuação:
 * - palavra: o trecho passa se todas as palavras dele estão na lista. Assim "Data de Crédito" passa, mas "Banco do
 *   Brasil" não: o "do" no meio de um dado mostraria a forma do dado;
 * - "frase entre aspas": o trecho passa se é a frase inteira;
 * - com alguma maiúscula, a palavra ou a frase diferencia maiúsculas; só em minúsculas, não diferencia;
 * - # comentário, até o fim da linha: para explicar de onde vem um item.
 */
export class Preservadas {
  private readonly palavras = new Conjunto();
  private readonly frases = new Conjunto();

  constructor(texto: string) {
    for (const [, frase, palavra] of texto.matchAll(ITEM)) {
      if (frase !== undefined) this.frases.adiciona(palavras(frase).join(" "));
      else if (palavra !== undefined) palavras(palavra).forEach(p => this.palavras.adiciona(p));
    }
  }

  /** Se o trecho passa sem ofuscar. */
  preserva(trecho: string): boolean {
    const comparaveis = palavras(trecho);
    return comparaveis.length > 0
      && (this.frases.tem(comparaveis.join(" ")) || comparaveis.every(p => this.palavras.tem(p)));
  }
}
