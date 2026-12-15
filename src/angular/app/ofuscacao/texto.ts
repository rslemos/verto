import { escreveNumero } from "./conteudo";
import { escreveString } from "./conteudo";
import type { Token } from "./conteudo";
import type { Troca } from "./conteudo";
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
  readonly tamanho: number;
}

// Kerning entre duas letras trocadas é do par original: some. Acima disso é espaço entre palavras e fica.
export const KERNING_MAXIMO = 100;
export type StringToken = Extract<Token, { tipo: "string" }>;

/**
 * Os códigos novos de cada string, posição a posição: cada glifo vira nenhum, um ou vários códigos (o falso pode ter
 * outro tamanho); `undefined` onde o glifo fica.
 */
export type Escolhas = Map<StringToken, (readonly number[] | undefined)[]>;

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

    const avanco = (codigo: number) => (fonte.largura(codigo) / 1000 * estado.tamanho + estado.espacamento) * estado.escala;
    const finais = originais.flatMap((codigo, i) => novos[i] ?? [codigo]);
    avancoOriginal += originais.reduce((total, codigo) => total + avanco(codigo), 0);
    avancoNovo += finais.reduce((total, codigo) => total + avanco(codigo), 0);
    if (novos.some(n => n !== undefined)) {
      const bytes = bytesDe(finais, fonte.bytesPorCodigo);
      trocas.push({ inicio: token.inicio, fim: token.fim, novo: escreveString(bytes, token.hex) });
    }
    if (originais.length > 0) {
      ultimoTrocado = novos[novos.length - 1] !== undefined;
    }
  }

  return { trocas, avancoOriginal, avancoNovo, tamanho: estado.tamanho };
}
