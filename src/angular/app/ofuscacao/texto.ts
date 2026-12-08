import { escreveNumero } from "./conteudo";
import { escreveString } from "./conteudo";
import type { Token } from "./conteudo";
import type { Troca } from "./conteudo";
import { sorteia } from "./embaralha";
import type { Fonte } from "./fonte";
import { FonteNaoSuportada } from "./fonte";

export interface Operacao {
  readonly operador: string;
  readonly inicio: number;
  readonly operandos: readonly Token[];
}

export interface EstadoTexto {
  fonte: Fonte | undefined;
  tamanho: number;
  /** Tz / 100 */
  escala: number;
  /** Tc */
  espacamento: number;
}

/** Um operador que mostra texto, já com os códigos sorteados e o quanto ele avança, antes e depois. */
export interface Exibicao {
  readonly trocas: readonly Troca[];
  readonly avancoOriginal: number;
  readonly avancoNovo: number;
  readonly comecaTrocado: boolean;
  readonly terminaTrocado: boolean;
  readonly tamanho: number;
}

// Kerning entre duas letras trocadas é do par original: some. Acima disso é espaço entre palavras e fica.
export const KERNING_MAXIMO = 100;
// Sorteios por palavra, ficando com o de largura total mais perto da original (que o começo da próxima palavra já
// entrega): sem isso a palavra falsa invade a seguinte.
const TENTATIVAS = 64;
const TOLERANCIA = 0.02;

type StringToken = Extract<Token, { tipo: "string" }>;

/** Um glifo trocável, com o que é preciso para medir a largura dele e das trocas. */
export interface Glifo {
  readonly token: StringToken;
  readonly posicao: number;
  readonly original: number;
  readonly fonte: Fonte;
  readonly candidatos: readonly number[];
  /** Tamanho × escala / 1000: multiplica a largura da fonte para dar o avanço. */
  readonly unidade: number;
}

/** Os códigos novos de cada string, posição a posição; `undefined` onde o glifo fica. */
export type Escolhas = Map<StringToken, (number | undefined)[]>;

export function sorteiaPalavra(palavra: readonly Glifo[], escolhas: Escolhas): void {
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

export function operacoes(tokens: readonly Token[]): Operacao[] {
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

export function codigos(bytes: Uint8Array, largura: 1 | 2): number[] {
  const lista: number[] = [];
  for (let i = 0; i + largura <= bytes.length; i += largura)
    lista.push(largura === 2 ? ((bytes[i] ?? 0) << 8) | (bytes[i + 1] ?? 0) : (bytes[i] ?? 0));
  return lista;
}

function bytesDe(lista: readonly number[], largura: 1 | 2): Uint8Array {
  return Uint8Array.from(lista.flatMap(c => largura === 2 ? [c >> 8, c & 0xff] : [c]));
}

/** Aplica os códigos escolhidos e mede o avanço, como o PDF calcula (9.4.4), antes e depois. */
export function exibe(operandos: readonly Token[], estado: EstadoTexto, escolhas: Escolhas): Exibicao {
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
