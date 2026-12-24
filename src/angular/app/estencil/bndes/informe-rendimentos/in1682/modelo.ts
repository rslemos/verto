import type { Caixa } from "../../../caixa";
import type { Rotulo } from "../../../caixa";
import type { Beneficiario } from "./informe-rendimentos-in1682";
import type { Cabecalho } from "./informe-rendimentos-in1682";
import type { Exclusivos } from "./informe-rendimentos-in1682";
import type { FontePagadora } from "./informe-rendimentos-in1682";
import type { Isentos } from "./informe-rendimentos-in1682";
import type { Processo } from "./informe-rendimentos-in1682";
import type { Responsavel } from "./informe-rendimentos-in1682";
import type { Tributaveis } from "./informe-rendimentos-in1682";

/** Um item dos quadros 3 a 5: uma linha, com o rótulo à esquerda e o valor, sem rótulo, alinhado à direita. */
export interface Item {
  /** O começo do rótulo, como no PDF (com mais de um, vale qualquer um); `undefined` se o rótulo traz dado. */
  readonly rotulo: string | readonly string[] | undefined;
  readonly topo: number;
  readonly base: number;
}

/**
 * Um modelo do informe: o lugar de cada campo na página. Todo modelo é o mesmo formulário da Receita, com os mesmos
 * quadros e campos; muda o programa que gera o PDF, e com ele o tamanho da página e a posição de cada coisa.
 */
export interface Modelo {
  /** Os textos fixos fora dos campos: o título do comprovante e os títulos dos quadros 1 a 6. */
  readonly titulos: readonly Rotulo[];
  /** Sem rótulo: o ano vem junto do texto fixo, no mesmo texto do PDF. */
  readonly cabecalho: { readonly [C in keyof Cabecalho]: Caixa };
  readonly fontePagadora: { readonly [C in keyof FontePagadora]: Rotulo };
  readonly beneficiario: { readonly [C in keyof Beneficiario]: Rotulo };
  /** Quadros 3 a 5: a faixa horizontal dos rótulos dos itens. */
  readonly rotuloX: readonly [number, number];
  /** Quadros 3 a 5: a faixa horizontal dos valores dos itens. */
  readonly valorX: readonly [number, number];
  readonly tributaveis: { readonly [C in keyof Tributaveis]: Item };
  readonly isentos: { readonly [C in Exclude<keyof Isentos, "descricaoDosOutros">]: Item };
  /** Quadro 4, item 9: a faixa horizontal da descrição dada pela fonte pagadora. */
  readonly descricaoDosOutrosX: readonly [number, number];
  readonly exclusivos: { readonly [C in keyof Exclusivos]: Item };
  /** Quadro 6: as caixas de um bloco, medidas a partir da linha do número do processo. */
  readonly processo: { readonly [C in Exclude<keyof Processo, "numero">]: Caixa };
  /** Quadro 8: os campos com o rótulo em cima, medidos a partir do título do quadro. */
  readonly responsavel: { readonly [C in keyof Responsavel]: Rotulo };
}
