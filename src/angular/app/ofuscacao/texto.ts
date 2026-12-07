import { decodePDFRawStream } from "pdf-lib";
import { PDFArray } from "pdf-lib";
import { PDFDict } from "pdf-lib";
import type { PDFDocument } from "pdf-lib";
import { PDFName } from "pdf-lib";
import type { PDFObject } from "pdf-lib";
import { PDFRawStream } from "pdf-lib";
import { PDFRef } from "pdf-lib";
import { aplica } from "./conteudo";
import { escreveNumero } from "./conteudo";
import { escreveString } from "./conteudo";
import type { Token } from "./conteudo";
import type { Troca } from "./conteudo";
import { tokeniza } from "./conteudo";
import { faixaDe } from "./embaralha";
import { sorteia } from "./embaralha";
import type { Fonte } from "./fonte";
import { FonteNaoSuportada } from "./fonte";
import { leFonte } from "./fonte";

interface Operacao {
  readonly operador: string;
  readonly inicio: number;
  readonly operandos: readonly Token[];
}

interface EstadoTexto {
  fonte: Fonte | undefined;
  tamanho: number;
  /** Tz / 100 */
  escala: number;
  /** Tc */
  espacamento: number;
}

/** Um operador que mostra texto, já com os códigos sorteados e o quanto ele avança, antes e depois. */
interface Exibicao {
  readonly trocas: readonly Troca[];
  readonly avancoOriginal: number;
  readonly avancoNovo: number;
  readonly comecaTrocado: boolean;
  readonly terminaTrocado: boolean;
  readonly tamanho: number;
}

const MOSTRA = new Set(["Tj", "TJ", "'", "\""]);
const POSICIONA = new Set(["Td", "TD", "Tm", "T*", "'", "\"", "BT", "ET"]);
// Kerning entre duas letras trocadas é do par original: some. Acima disso é espaço entre palavras e fica.
const KERNING_MAXIMO = 100;
// Avanço original que difere da largura do glifo menos que isso é arredondamento (que também diz qual era o glifo).
const ARREDONDAMENTO = 0.1;
// Sorteios por palavra, ficando com o de largura total mais perto da original (que o começo da próxima palavra já
// entrega): sem isso a palavra falsa invade a seguinte.
const TENTATIVAS = 64;
const TOLERANCIA = 0.02;

type StringToken = Extract<Token, { tipo: "string" }>;

/** Um glifo trocável, com o que é preciso para medir a largura dele e das trocas. */
interface Glifo {
  readonly token: StringToken;
  readonly posicao: number;
  readonly original: number;
  readonly fonte: Fonte;
  readonly candidatos: readonly number[];
  /** Tamanho × escala / 1000: multiplica a largura da fonte para dar o avanço. */
  readonly unidade: number;
}

/** Os códigos novos de cada string, posição a posição; `undefined` onde o glifo fica. */
type Escolhas = Map<StringToken, (number | undefined)[]>;

function sorteiaPalavra(palavra: readonly Glifo[], escolhas: Escolhas): void {
  if (palavra.length === 0) return;
  const avanco = (codigos: readonly number[]) =>
    codigos.reduce((total, codigo, i) => total + (palavra[i]?.fonte.largura(codigo) ?? 0) * (palavra[i]?.unidade ?? 0), 0);
  const alvo = avanco(palavra.map(g => g.original));
  let melhor: number[] = [];
  let melhorDiferenca = Infinity;
  for (let tentativa = 0; tentativa < TENTATIVAS && melhorDiferenca > TOLERANCIA * alvo; tentativa++) {
    const sorteio = palavra.map(g => sorteia(g.candidatos) ?? g.original);
    const diferenca = Math.abs(avanco(sorteio) - alvo);
    if (diferenca < melhorDiferenca) {
      melhor = sorteio;
      melhorDiferenca = diferenca;
    }
  }
  palavra.forEach((g, i) => {
    const lista = escolhas.get(g.token) ?? [];
    lista[g.posicao] = melhor[i];
    escolhas.set(g.token, lista);
  });
}

function operacoes(tokens: readonly Token[]): Operacao[] {
  const lista: Operacao[] = [];
  let operandos: Token[] = [];
  for (const token of tokens) {
    if (token.tipo === "operador") {
      lista.push({ operador: token.valor, inicio: operandos[0]?.inicio ?? token.inicio, operandos });
      operandos = [];
    } else {
      operandos.push(token);
    }
  }
  return lista;
}

function codigos(bytes: Uint8Array, largura: 1 | 2): number[] {
  const lista: number[] = [];
  for (let i = 0; i + largura <= bytes.length; i += largura)
    lista.push(largura === 2 ? ((bytes[i] ?? 0) << 8) | (bytes[i + 1] ?? 0) : (bytes[i] ?? 0));
  return lista;
}

function bytesDe(lista: readonly number[], largura: 1 | 2): Uint8Array {
  return Uint8Array.from(lista.flatMap(c => largura === 2 ? [c >> 8, c & 0xff] : [c]));
}

/** Aplica os códigos escolhidos e mede o avanço, como o PDF calcula (9.4.4), antes e depois. */
function exibe(operandos: readonly Token[], estado: EstadoTexto, escolhas: Escolhas): Exibicao {
  const fonte = estado.fonte;
  if (!fonte) throw new FonteNaoSuportada("texto mostrado sem fonte selecionada");
  const unidade = estado.tamanho * estado.escala;
  const trocas: Troca[] = [];
  let avancoOriginal = 0;
  let avancoNovo = 0;
  let comecaTrocado: boolean | undefined;
  let ultimoTrocado = false;
  let kerningPendente: Extract<Token, { tipo: "numero" }> | undefined;

  for (const token of operandos) {
    if (token.tipo === "numero") {
      // só os números dentro do array do TJ chegam aqui como kerning
      avancoOriginal -= token.valor / 1000 * unidade;
      avancoNovo -= token.valor / 1000 * unidade;
      kerningPendente = token;
      continue;
    }
    if (token.tipo !== "string") continue;

    const originais = codigos(token.bytes, fonte.bytesPorCodigo);
    const escolhidos = escolhas.get(token) ?? [];
    const novos = originais.map((_, i) => escolhidos[i]);

    const primeiroTrocado = novos[0] !== undefined;
    if (kerningPendente && ultimoTrocado && primeiroTrocado && Math.abs(kerningPendente.valor) < KERNING_MAXIMO) {
      avancoNovo += kerningPendente.valor / 1000 * unidade;
      trocas.push({ inicio: kerningPendente.inicio, fim: kerningPendente.fim, novo: escreveNumero(0) });
    }
    kerningPendente = undefined;

    originais.forEach((codigo, i) => {
      avancoOriginal += (fonte.largura(codigo) / 1000 * estado.tamanho + estado.espacamento) * estado.escala;
      avancoNovo += (fonte.largura(novos[i] ?? codigo) / 1000 * estado.tamanho + estado.espacamento) * estado.escala;
    });
    if (novos.some(n => n !== undefined)) {
      const bytes = bytesDe(originais.map((codigo, i) => novos[i] ?? codigo), fonte.bytesPorCodigo);
      trocas.push({ inicio: token.inicio, fim: token.fim, novo: escreveString(bytes, token.hex) });
    }
    if (originais.length > 0) {
      comecaTrocado ??= primeiroTrocado;
      ultimoTrocado = novos[novos.length - 1] !== undefined;
    }
  }

  return { trocas, avancoOriginal, avancoNovo, comecaTrocado: comecaTrocado ?? false, terminaTrocado: ultimoTrocado, tamanho: estado.tamanho };
}

const nome = (texto: string) => PDFName.of(texto);

class Ofuscador {
  private readonly fontes = new Map<PDFDict, Fonte>();
  private readonly feitos = new Set<string>();

  constructor(private readonly doc: PDFDocument) {}

  private fonte(recursos: PDFDict | undefined, chave: string): Fonte {
    const dict = recursos?.lookupMaybe(nome("Font"), PDFDict)?.lookupMaybe(nome(chave.slice(1)), PDFDict);
    if (!dict) throw new FonteNaoSuportada(`${chave} não está nos recursos`);
    let fonte = this.fontes.get(dict);
    if (!fonte) {
      fonte = leFonte(dict);
      this.fontes.set(dict, fonte);
    }
    return fonte;
  }

  /** Embaralha o texto de uma sequência de streams de conteúdo (as partes de uma página, ou um Form XObject). */
  conteudo(refs: readonly PDFRef[], recursos: PDFDict | undefined, inicial: EstadoTexto): void {
    let estado = { ...inicial };
    const pilha: EstadoTexto[] = [];
    let deriva = 0;

    for (const ref of refs) {
      const stream = this.doc.context.lookup(ref);
      if (!(stream instanceof PDFRawStream)) continue;
      const dados = decodePDFRawStream(stream).decode();
      const ops = operacoes(tokeniza(dados));

      // 1ª passada: o estado (fonte, tamanho) que vale em cada operador de texto, e o sorteio palavra por palavra
      const estados = new Map<number, EstadoTexto>();
      const escolhas: Escolhas = new Map();
      let palavra: Glifo[] = [];
      const fechaPalavra = () => {
        sorteiaPalavra(palavra, escolhas);
        palavra = [];
      };
      ops.forEach((op, i) => {
        const numeros = op.operandos.flatMap(t => t.tipo === "numero" ? [t.valor] : []);
        if (op.operador === "Td" || op.operador === "TD" ? numeros[1] !== 0 : POSICIONA.has(op.operador)) fechaPalavra();
        switch (op.operador) {
          case "q": pilha.push({ ...estado }); break;
          case "Q": estado = pilha.pop() ?? estado; break;
          case "Tf": {
            const chave = op.operandos.find(t => t.tipo === "nome");
            if (chave?.tipo === "nome") estado.fonte = this.fonte(recursos, chave.valor);
            estado.tamanho = numeros[0] ?? estado.tamanho;
            break;
          }
          case "Tz": estado.escala = (numeros[0] ?? 100) / 100; break;
          case "Tc": estado.espacamento = numeros[0] ?? 0; break;
          case "\"": estado.espacamento = numeros[1] ?? estado.espacamento; break;
          case "Do": {
            const chave = op.operandos.find(t => t.tipo === "nome");
            if (chave?.tipo === "nome") this.formulario(recursos, chave.valor, estado);
            break;
          }
        }
        if (!MOSTRA.has(op.operador)) return;
        const fonte = estado.fonte;
        if (!fonte) throw new FonteNaoSuportada("texto mostrado sem fonte selecionada");
        estados.set(i, { ...estado });
        for (const token of op.operandos) {
          if (token.tipo === "numero" && op.operador === "TJ" && Math.abs(token.valor) >= KERNING_MAXIMO) fechaPalavra();
          if (token.tipo !== "string") continue;
          codigos(token.bytes, fonte.bytesPorCodigo).forEach((original, posicao) => {
            const caractere = fonte.caractere(original);
            const faixa = caractere === undefined ? undefined : faixaDe(caractere);
            if (!faixa) return fechaPalavra();
            palavra.push({ token, posicao, original, fonte, candidatos: fonte.candidatos(faixa), unidade: estado.tamanho * estado.escala / 1000 });
          });
        }
      });
      fechaPalavra();

      const exibicoes = new Map<number, Exibicao>();
      for (const [i, estadoAli] of estados) {
        const op = ops[i];
        if (op) exibicoes.set(i, exibe(op.operandos.filter(t => t.tipo === "string" || t.tipo === "numero" && op.operador === "TJ"), estadoAli, escolhas));
      }

      // 2ª passada: posições. Dentro de uma palavra trocada, o avanço vem só da letra nova; na primeira âncora
      // (letra não trocada, outra linha) a posição original volta, e o começo de cada palavra fica onde estava.
      const trocas: Troca[] = [...exibicoes.values()].flatMap(e => e.trocas);
      let anterior: Exibicao | undefined;
      ops.forEach((op, i) => {
        if (op.operador === "BT" || op.operador === "Tm") deriva = 0;
        if ((op.operador === "T*" || op.operador === "'" || op.operador === "\"") && deriva !== 0) {
          const volta = escreveNumero(-deriva);
          trocas.push({ inicio: op.inicio, fim: op.inicio, novo: Uint8Array.from([...volta, ...Array.from(" 0 Td ", c => c.charCodeAt(0))]) });
          deriva = 0;
        }
        if (op.operador === "Td" || op.operador === "TD") {
          const [tx, ty] = op.operandos;
          if (tx?.tipo !== "numero" || ty?.tipo !== "numero") return;
          const proxima = this.proxima(ops, exibicoes, i);
          let novo: number;
          if (ty.valor === 0 && anterior?.terminaTrocado && proxima?.comecaTrocado) {
            const folga = tx.valor - anterior.avancoOriginal;
            novo = anterior.avancoNovo + (Math.abs(folga) < ARREDONDAMENTO * anterior.tamanho ? 0 : folga);
            deriva += novo - tx.valor;
          } else {
            novo = tx.valor - deriva;
            deriva = 0;
          }
          if (novo !== tx.valor) trocas.push({ inicio: tx.inicio, fim: tx.fim, novo: escreveNumero(novo) });
        }
        if (POSICIONA.has(op.operador)) anterior = undefined;
        anterior = exibicoes.get(i) ?? anterior;
      });

      if (trocas.length > 0) this.regrava(ref, stream, aplica(dados, trocas));
    }
  }

  /** O próximo operador de texto antes de qualquer reposicionamento. */
  private proxima(ops: readonly Operacao[], exibicoes: Map<number, Exibicao>, i: number): Exibicao | undefined {
    for (let j = i + 1; j < ops.length; j++) {
      const op = ops[j];
      if (!op) break;
      if (POSICIONA.has(op.operador)) return undefined;
      const exibicao = exibicoes.get(j);
      if (exibicao) return exibicao;
    }
    return undefined;
  }

  private formulario(recursos: PDFDict | undefined, chave: string, estado: EstadoTexto): void {
    const xobjetos = recursos?.lookupMaybe(nome("XObject"), PDFDict);
    const ref = xobjetos?.get(nome(chave.slice(1)));
    if (!(ref instanceof PDFRef) || this.feitos.has(ref.toString())) return;
    this.feitos.add(ref.toString());
    const stream = this.doc.context.lookup(ref);
    if (!(stream instanceof PDFRawStream) || stream.dict.lookupMaybe(nome("Subtype"), PDFName)?.asString() !== "/Form") return;
    this.conteudo([ref], stream.dict.lookupMaybe(nome("Resources"), PDFDict) ?? recursos, estado);
  }

  private regrava(ref: PDFRef, original: PDFRawStream, dados: Uint8Array): void {
    const dict: Record<string, PDFObject> = {};
    for (const [chave, valor] of original.dict.entries()) {
      if (!["/Filter", "/DecodeParms", "/Length"].includes(chave.asString())) dict[chave.asString().slice(1)] = valor;
    }
    const comprimido = original.dict.has(nome("Filter"));
    this.doc.context.assign(ref, comprimido ? this.doc.context.flateStream(dados, dict) : this.doc.context.stream(dados, dict));
  }

  paginas(): void {
    for (const pagina of this.doc.getPages()) {
      const contents = pagina.node.get(nome("Contents"));
      const refs = contents instanceof PDFRef ? [contents]
        : contents instanceof PDFArray ? contents.asArray().filter((r): r is PDFRef => r instanceof PDFRef)
        : [];
      this.conteudo(refs, pagina.node.Resources(), { fonte: undefined, tamanho: 0, escala: 1, espacamento: 0 });
    }
  }
}

/** Embaralha o texto desenhado nas páginas, recalculando as posições pelas letras novas. */
export function ofuscaTexto(doc: PDFDocument): void {
  new Ofuscador(doc).paginas();
}
