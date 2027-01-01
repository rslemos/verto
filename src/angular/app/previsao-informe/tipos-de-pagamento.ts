import type { TipoDoPagamento } from "../pagamento-bndes/pagamento";

/** O nome de cada tipo de pagamento, na ordem da tela. */
const NOMES: { readonly [T in TipoDoPagamento | "sem-tipo"]: string } = {
  "mensal": "mensal",
  "adiantamento": "adiantamento",
  "ferias": "férias",
  "decimo-terceiro": "13º",
  "plr": "PLR",
  "outros": "outros",
  "sem-tipo": "sem tipo",
};

/** Quantos pagamentos de um tipo, com o nome do tipo na tela. */
export interface PagamentosDoTipo {
  readonly nome: string;
  readonly quantos: number;
}

/** Os tipos com algum pagamento, na ordem da tela. */
export function porTipo(quantos: ReadonlyMap<string, number>): readonly PagamentosDoTipo[] {
  return Object.entries(NOMES).flatMap(([tipo, nome]) => {
    const n = quantos.get(tipo);
    return n === undefined ? [] : [{ nome, quantos: n }];
  });
}
