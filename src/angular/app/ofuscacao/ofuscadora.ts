import { decodePDFRawStream } from "pdf-lib";
import { PDFArray } from "pdf-lib";
import { PDFDict } from "pdf-lib";
import { PDFDocument } from "pdf-lib";
import { PDFHexString } from "pdf-lib";
import { PDFName } from "pdf-lib";
import type { PDFObject } from "pdf-lib";
import { PDFRawStream } from "pdf-lib";
import { PDFRef } from "pdf-lib";
import { PDFStream } from "pdf-lib";
import { PDFString } from "pdf-lib";
import { aplica } from "./conteudo";
import { escreveNumero } from "./conteudo";
import type { Troca } from "./conteudo";
import { tokeniza } from "./conteudo";
import { embaralhaPreservando } from "./embaralha";
import { faixaDe } from "./embaralha";
import { semZeroAEsquerda } from "./embaralha";
import type { Fonte } from "./fonte";
import { FonteNaoSuportada } from "./fonte";
import { leFonte } from "./fonte";
import { preservaTrecho } from "./preservadas";
import type { Escolhas } from "./texto";
import type { EstadoTexto } from "./texto";
import type { Exibicao } from "./texto";
import type { Glifo } from "./texto";
import { KERNING_MAXIMO } from "./texto";
import type { Operacao } from "./texto";
import { codigos } from "./texto";
import { exibe } from "./texto";
import { operacoes } from "./texto";
import { sorteiaPalavra } from "./texto";

// Strings que ficam, em qualquer dicionário: software que gerou o PDF (pista para reconhecer o documento, não é dado
// pessoal), datas e idioma.
const CHAVES_MANTIDAS = new Set(["/Creator", "/Producer", "/CreationDate", "/ModDate", "/Trapped", "/Lang"]);
const MOSTRA = new Set(["Tj", "TJ", "'", "\""]);
const POSICIONA = new Set(["Td", "TD", "Tm", "T*", "'", "\"", "BT", "ET"]);
// Avanço original que difere da largura do glifo menos que isso é arredondamento (que também diz qual era o glifo).
const ARREDONDAMENTO = 0.1;
// Salto além do avanço da letra anterior, em fração do tamanho da fonte, que separa palavras sem espaço desenhado
// (uma coluna e a seguinte na mesma linha).
const SALTO_ENTRE_PALAVRAS = 0.25;

function textoPdf(texto: string): PDFString | PDFHexString {
  // texto ASCII vira string literal, como costuma vir; o resto vai em hex (UTF-16), que aceita qualquer caractere
  if (!/^[\x20-\x7e]*$/.test(texto)) return PDFHexString.fromText(texto);
  return PDFString.of(texto.replace(/[\\()]/g, c => `\\${c}`));
}

/**
 * Grava no mesmo formato do original. Sem object streams, o que estava comprimido dentro deles sai solto e o arquivo
 * pode triplicar; com eles, um PDF clássico mudaria de formato.
 */
function usaObjectStreams(pdf: Uint8Array): boolean {
  return new TextDecoder("latin1").decode(pdf).includes("/ObjStm");
}

export interface Configuracao {
  /** Palavras (rótulos do documento, já normalizadas) que passam como estão. */
  readonly preservadas: ReadonlySet<string>;
}

const nome = (texto: string) => PDFName.of(texto);

/**
 * Ofusca um arquivo. Nasce com o arquivo e vale para ele só; a configuração pode mudar a qualquer momento e cada
 * resultado sai da configuração do momento. Todo resultado parte do original, porque a pdf-lib altera o documento
 * carregado.
 */
export class Ofuscadora {
  config: Configuracao = { preservadas: new Set() };

  // Chaveados pelos objetos de cada documento carregado: somem com ele, e um resultado não confunde os de outro.
  private readonly fontes = new WeakMap<PDFDict, Fonte>();
  private readonly feitos = new WeakSet<PDFRawStream>();

  private constructor(private readonly original: Uint8Array) {}

  static async de(arquivo: Blob): Promise<Ofuscadora> {
    return new Ofuscadora(new Uint8Array(await arquivo.arrayBuffer()));
  }

  /** Uma cópia do PDF com os dados pessoais embaralhados e a mesma aparência. */
  async resultadoOfuscado(): Promise<Blob> {
    // sem updateMetadata, a pdf-lib carimbaria o próprio nome como Producer
    const doc = await PDFDocument.load(this.original, { updateMetadata: false });
    this.foraDasPaginas(doc);
    this.paginas(doc);
    const bytes = await doc.save({ useObjectStreams: usaObjectStreams(this.original) });
    // a pdf-lib tipa o resultado como Uint8Array<ArrayBufferLike>; o Blob quer ArrayBuffer de verdade
    return new Blob([new Uint8Array(bytes)], { type: "application/pdf" });
  }

  /**
   * Embaralha toda string do arquivo, onde quer que esteja (metadados, anotações, marcadores, formulários, objetos que
   * nada referencia mas vão gravados), e tira o XMP, que repete os metadados em XML sem nada que sirva à estrutura.
   */
  private foraDasPaginas(doc: PDFDocument): void {
    for (const [ref, objeto] of doc.context.enumerateIndirectObjects()) {
      if (objeto instanceof PDFStream && objeto.dict.lookupMaybe(nome("Type"), PDFName)?.asString() === "/Metadata")
        doc.context.delete(ref);
      else
        doc.context.assign(ref, this.embaralhaStrings(objeto));
    }
    const info = doc.context.trailerInfo.Info;
    if (info && !(info instanceof PDFRef)) doc.context.trailerInfo.Info = this.embaralhaStrings(info);
  }

  private embaralhaStrings(objeto: PDFObject): PDFObject {
    if (objeto instanceof PDFString || objeto instanceof PDFHexString)
      return textoPdf(embaralhaPreservando(objeto.decodeText(), this.config.preservadas));
    const dict = objeto instanceof PDFStream ? objeto.dict : objeto instanceof PDFDict ? objeto : undefined;
    if (dict) {
      dict.delete(nome("Metadata"));
      for (const [chave, valor] of dict.entries())
        if (!CHAVES_MANTIDAS.has(chave.asString())) dict.set(chave, this.embaralhaStrings(valor));
    }
    if (objeto instanceof PDFArray) objeto.asArray().forEach((valor, i) => objeto.set(i, this.embaralhaStrings(valor)));
    return objeto;
  }

  /** Embaralha o texto desenhado nas páginas, recalculando as posições pelas letras novas. */
  private paginas(doc: PDFDocument): void {
    for (const pagina of doc.getPages()) {
      const contents = pagina.node.get(nome("Contents"));
      const refs = contents instanceof PDFRef ? [contents]
        : contents instanceof PDFArray ? contents.asArray().filter((r): r is PDFRef => r instanceof PDFRef)
        : [];
      this.conteudo(doc, refs, pagina.node.Resources(), { fonte: undefined, tamanho: 0, escala: 1, espacamento: 0 });
    }
  }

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
  private conteudo(doc: PDFDocument, refs: readonly PDFRef[], recursos: PDFDict | undefined, inicial: EstadoTexto): void {
    let estado = { ...inicial };
    const pilha: EstadoTexto[] = [];
    let deriva = 0;

    for (const ref of refs) {
      const stream = doc.context.lookup(ref);
      if (!(stream instanceof PDFRawStream)) continue;
      const dados = decodePDFRawStream(stream).decode();
      const ops = operacoes(tokeniza(dados));

      // 1ª passada: o estado (fonte, tamanho) que vale em cada operador de texto, e o sorteio trecho por trecho.
      // Trecho é o texto entre dois reposicionamentos (quebra de linha, salto); palavra é o pedaço do trecho entre
      // espaços. Um trecho só fica como está se todas as palavras dele estão na whitelist.
      const estados = new Map<number, EstadoTexto>();
      const escolhas: Escolhas = new Map();
      type Letra = { glifo: Glifo | undefined; caractere: string };
      let palavra: Letra[] = [];
      let trecho: Letra[][] = [];
      let ultimoAvanco = 0;
      const fechaPalavra = () => {
        if (palavra.length > 0) trecho.push(palavra);
        palavra = [];
      };
      const fechaTrecho = () => {
        fechaPalavra();
        const preservado = preservaTrecho(trecho.map(p => p.map(l => l.caractere).join("")), this.config.preservadas);
        for (const letras of preservado ? [] : trecho) {
          const caracteres = letras.map(l => l.caractere);
          let pedaco: Glifo[] = [];
          for (const [i, { glifo }] of [...letras, { glifo: undefined }].entries()) {
            if (glifo) {
              pedaco.push(!semZeroAEsquerda(caracteres, i) ? glifo
                : { ...glifo, candidatos: glifo.candidatos.filter(c => glifo.fonte.caractere(c) !== "0") });
            } else {
              sorteiaPalavra(pedaco, escolhas);
              pedaco = [];
            }
          }
        }
        trecho = [];
      };
      ops.forEach((op, i) => {
        const numeros = op.operandos.flatMap(t => t.tipo === "numero" ? [t.valor] : []);
        const salto = (numeros[0] ?? 0) - ultimoAvanco > SALTO_ENTRE_PALAVRAS * estado.tamanho;
        if (op.operador === "Td" || op.operador === "TD" ? numeros[1] !== 0 || salto : POSICIONA.has(op.operador)) fechaTrecho();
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
            if (chave?.tipo === "nome") this.formulario(doc, recursos, chave.valor, estado);
            break;
          }
        }
        if (!MOSTRA.has(op.operador)) return;
        const fonte = estado.fonte;
        if (!fonte) throw new FonteNaoSuportada("texto mostrado sem fonte selecionada");
        estados.set(i, { ...estado });
        ultimoAvanco = 0;
        for (const token of op.operandos) {
          if (token.tipo === "numero" && op.operador === "TJ" && Math.abs(token.valor) >= KERNING_MAXIMO) fechaTrecho();
          if (token.tipo !== "string") continue;
          codigos(token.bytes, fonte.bytesPorCodigo).forEach((original, posicao) => {
            ultimoAvanco += (fonte.largura(original) / 1000 * estado.tamanho + estado.espacamento) * estado.escala;
            const caractere = fonte.caractere(original);
            if (caractere === undefined) return fechaTrecho();
            if (/^\s*$/u.test(caractere)) return fechaPalavra();
            const faixa = faixaDe(caractere);
            const unidade = estado.tamanho * estado.escala / 1000;
            palavra.push({ caractere, glifo: faixa && { token, posicao, original, fonte, candidatos: fonte.candidatos(faixa), unidade } });
          });
        }
      });
      fechaTrecho();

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

      if (trocas.length > 0) this.regrava(doc, ref, stream, aplica(dados, trocas));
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

  private formulario(doc: PDFDocument, recursos: PDFDict | undefined, chave: string, estado: EstadoTexto): void {
    const xobjetos = recursos?.lookupMaybe(nome("XObject"), PDFDict);
    const ref = xobjetos?.get(nome(chave.slice(1)));
    if (!(ref instanceof PDFRef)) return;
    const stream = doc.context.lookup(ref);
    if (!(stream instanceof PDFRawStream) || this.feitos.has(stream)) return;
    this.feitos.add(stream);
    if (stream.dict.lookupMaybe(nome("Subtype"), PDFName)?.asString() !== "/Form") return;
    this.conteudo(doc, [ref], stream.dict.lookupMaybe(nome("Resources"), PDFDict) ?? recursos, estado);
  }

  private regrava(doc: PDFDocument, ref: PDFRef, original: PDFRawStream, dados: Uint8Array): void {
    const dict: Record<string, PDFObject> = {};
    for (const [chave, valor] of original.dict.entries()) {
      if (!["/Filter", "/DecodeParms", "/Length"].includes(chave.asString())) dict[chave.asString().slice(1)] = valor;
    }
    const comprimido = original.dict.has(nome("Filter"));
    doc.context.assign(ref, comprimido ? doc.context.flateStream(dados, dict) : doc.context.stream(dados, dict));
  }
}
