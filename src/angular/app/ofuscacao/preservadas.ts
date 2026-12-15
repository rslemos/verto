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

// o que vai entre barras: qualquer coisa na mesma linha, com a barra escapada
const DELIMITADO = String.raw`(?:\\.|[^\\/\n])*`;

// um item da lista. Como no shell, o # só abre comentário no começo de um item; colado numa palavra (C#), dentro das
// aspas ou entre as barras, é um caractere qualquer.
const ITEM = new RegExp([
  String.raw`"([^"]*)"`, // "frase entre aspas"
  String.raw`(?<=^|\s)#.*`, // comentário
  String.raw`(?<=^|\s)\/(${DELIMITADO})\/([a-z]*)(?=\s|$)`, // /regex/flags
  String.raw`(?<=^|\s)s\/(${DELIMITADO})\/(${DELIMITADO})\/([a-z]*)(?=\s|$)`, // s/regex/troca/flags
  String.raw`("[^"]*$|(?<=^|\s)s?\/\S*)`, // começou como frase, regex ou troca e não fechou
  String.raw`(\S+)`, // palavra solta
].join("|"), "gu");

/** O regex que casa com o trecho inteiro, como se viesse entre ^ e $. */
function inteiro(regex: string, flags: string | undefined): RegExp {
  return new RegExp(`^(?:${regex})$`, flags);
}

/** Item que o usuário escreveu errado: regex inválido, aspas ou barra sem fechar. */
class ItemErrado extends Error {}

/**
 * A whitelist: os rótulos do documento que passam sem ofuscar. É escrita como itens separados por espaço, sempre
 * ignorando a pontuação:
 * - palavra: o trecho passa se todas as palavras dele estão na lista. Assim "Data de Crédito" passa, mas "Banco do
 *   Brasil" não: o "do" no meio de um dado mostraria a forma do dado;
 * - "frase entre aspas": o trecho passa se é a frase inteira;
 * - com alguma maiúscula, a palavra ou a frase diferencia maiúsculas; só em minúsculas, não diferencia;
 * - /regex/flags: o trecho passa se o regex casa com ele inteiro, como se viesse entre ^ e $. O regex vê o trecho como
 *   está, com maiúsculas e pontuação. Casar só um pedaço não basta: o resto do trecho mostraria a forma do dado;
 * - s/regex/troca/flags: o trecho que casa com o regex (pela mesma regra) sai com a troca, sem ofuscar. Serve para
 *   tirar dos rótulos o nome do emissor. Se a fonte do PDF não desenha algum caractere da troca, a regra não vale e
 *   o trecho é ofuscado;
 * - # comentário, até o fim da linha: para explicar de onde vem um item.
 *
 * Item escrito errado não vale: fica em erros, para o usuário corrigir.
 */
export class Preservadas {
  private readonly palavras = new Conjunto();
  private readonly frases = new Conjunto();
  private readonly regexes: RegExp[] = [];
  private readonly trocas: { readonly regex: RegExp; readonly troca: string }[] = [];

  /** Os itens escritos errado, cada um com o motivo. */
  readonly erros: string[] = [];

  constructor(texto: string) {
    for (const [item, frase, regex, flags, deTroca, troca, flagsDeTroca, errado, palavra] of texto.matchAll(ITEM)) {
      try {
        if (frase !== undefined) this.frases.adiciona(palavras(frase).join(" "));
        else if (regex !== undefined) this.regexes.push(inteiro(regex, flags));
        else if (deTroca !== undefined && troca !== undefined)
          this.trocas.push({ regex: inteiro(deTroca, flagsDeTroca), troca: troca.replaceAll("\\/", "/") });
        else if (errado !== undefined) throw new ItemErrado(errado.startsWith('"') ? "aspas sem fechar" : "barra sem fechar");
        else if (palavra !== undefined) palavras(palavra).forEach(p => this.palavras.adiciona(p));
      } catch (erro) {
        if (!(erro instanceof ItemErrado || erro instanceof SyntaxError)) throw erro;
        const motivo = erro instanceof ItemErrado ? erro.message : "regex inválido";
        this.erros.push(`${item.split("\n")[0]}: ${motivo}`);
      }
    }
  }

  /**
   * O que sai no lugar do trecho sem ofuscar: o próprio trecho, ou a troca de um s///. Nada, se o trecho deve ser
   * ofuscado. Quem desenha diz que caracteres consegue desenhar.
   */
  passa(trecho: string, desenha: (caractere: string) => boolean = () => true): string | undefined {
    for (const { regex, troca } of this.trocas) {
      // search, e não test: com a flag g, o test lembraria onde parou
      if (trecho.search(regex) !== 0) continue;
      const trocado = trecho.replace(regex, troca);
      if (Array.from(trocado).every(desenha)) return trocado;
    }
    return this.preserva(trecho) ? trecho : undefined;
  }

  private preserva(trecho: string): boolean {
    if (this.regexes.some(r => trecho.search(r) === 0)) return true;
    const comparaveis = palavras(trecho);
    return comparaveis.length > 0
      && (this.frases.tem(comparaveis.join(" ")) || comparaveis.every(p => this.palavras.tem(p)));
  }
}
