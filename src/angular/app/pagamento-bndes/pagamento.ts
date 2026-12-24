import type { Queryable } from "../database";

/**
 * A classificação do pagamento, que não depende do PDF de onde ele veio.
 * Cada estêncil traduz o que sabe para um destes; `undefined` quando o estêncil não sabe.
 * Férias é mais um tipo de pagamento: o comprovante só é documento separado por causa do SAP.
 */
export type TipoDoPagamento = "mensal" | "adiantamento" | "decimo-terceiro" | "plr" | "ferias" | "outros";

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
  readonly rubricas: readonly RubricaLiquida[];
  /** Em centavos. Total não lido fica de fora. */
  readonly totais: TotaisLiquidos;
}

/** Uma linha da tabela de rubricas, com o valor já com sinal. */
export interface RubricaLiquida {
  /** A posição na tabela do PDF, a partir de 1. */
  readonly linha: number;
  readonly codigo: string;
  readonly descricao: string | undefined;
  /** Em centésimos. */
  readonly quantidade: bigint | undefined;
  /** Em centavos: o provento menos o desconto. */
  readonly valor: bigint;
}

/** Os nomes dos totais, iguais para todos os estênceis: o mesmo total tem o mesmo nome em todo pagamento. */
export type NomeDoTotal =
  | "proventos" | "descontos" | "liquido"
  | "proximo-adiantamento" | "remuneracao-contratual" | "fgts-a-depositar"
  | "base-ir" | "base-inss" | "base-fgts" | "base-associacoes" | "base-fapes";

export type TotaisLiquidos = { readonly [N in NomeDoTotal]?: bigint };

/** Grava o pagamento líquido, dentro da transação de quem salva o arquivo. */
export async function gravaLiquido(tx: Queryable, pagamento: PagamentoLiquido): Promise<void> {
  // non-ANSI: RETURNING (SQLite 3.35+, MariaDB 10.5+)
  const [linha] = await tx.query(
    "INSERT INTO pagamento_bndes (tipo, data_credito, competencia) VALUES ($1, $2, $3) RETURNING id",
    [pagamento.tipo ?? null, pagamento.dataCredito, pagamento.competencia ?? null],
  );
  const id = linha?.["id"];
  if (typeof id !== "number")
    throw new Error(`INSERT em pagamento_bndes não devolveu id numérico: ${String(id)}`);

  for (const rubrica of pagamento.rubricas) {
    await tx.execute(
      "INSERT INTO pagamento_bndes_rubrica (pagamento_id, linha, codigo, descricao, quantidade, valor)"
        + " VALUES ($1, $2, $3, $4, $5, $6)",
      [
        id, rubrica.linha, rubrica.codigo, rubrica.descricao ?? null,
        rubrica.quantidade === undefined ? null : decimal(rubrica.quantidade), decimal(rubrica.valor),
      ],
    );
  }
  for (const [nome, valor] of Object.entries(pagamento.totais)) {
    await tx.execute(
      "INSERT INTO pagamento_bndes_total (pagamento_id, nome, valor) VALUES ($1, $2, $3)",
      [id, nome, decimal(valor)],
    );
  }
}

/** Centavos (ou centésimos) como o banco recebe um DECIMAL: "-1234.56". */
function decimal(centesimos: bigint): string {
  const sinal = centesimos < 0n ? "-" : "";
  const absoluto = centesimos < 0n ? -centesimos : centesimos;
  return `${sinal}${absoluto / 100n}.${String(absoluto % 100n).padStart(2, "0")}`;
}
