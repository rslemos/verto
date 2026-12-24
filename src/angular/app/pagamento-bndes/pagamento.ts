import type { Queryable } from "../database";

/**
 * A classificação do pagamento, que não depende do PDF de onde ele veio.
 * Cada estêncil traduz o que sabe para um destes; `undefined` quando o estêncil não sabe.
 */
export type TipoDoPagamento = "mensal" | "adiantamento" | "decimo-terceiro" | "plr" | "outros";

/**
 * Um pagamento do BNDES, com os valores já interpretados.
 * Independente do arquivo e do extraído: não aponta para nenhum dos dois.
 */
export interface PagamentoLiquido {
  readonly tipo: TipoDoPagamento | undefined;
  /** "2026-03-20" */
  readonly dataCredito: string;
  /** A competência, como o contracheque a escreve: "2026-03-01". Só o contracheque tem competência. */
  readonly competencia: string | undefined;
}

/** Grava o pagamento líquido, dentro da transação de quem salva o arquivo. */
export async function gravaLiquido(tx: Queryable, pagamento: PagamentoLiquido): Promise<void> {
  await tx.execute(
    "INSERT INTO pagamento_bndes (tipo, data_credito, competencia) VALUES ($1, $2, $3)",
    [pagamento.tipo ?? null, pagamento.dataCredito, pagamento.competencia ?? null],
  );
}
