import type { NomeDoTotal } from "../../pagamento-bndes/pagamento";
import type { RubricaLiquida } from "../../pagamento-bndes/pagamento";
import type { TotaisLiquidos } from "../../pagamento-bndes/pagamento";
import { leValor } from "./leitura";

/** Lê os totais em centavos; o total não lido (`null`) fica de fora. */
export function leTotais(textos: { readonly [N in NomeDoTotal]?: string | null }): TotaisLiquidos {
  return Object.fromEntries(
    Object.entries(textos).flatMap(([nome, texto]) => texto === null ? [] : [[nome, leValor(texto)]]),
  );
}

/** Uma linha da tabela de rubricas como lida, igual no contracheque e nas férias. */
export interface RubricaLida {
  readonly codigo: string | null;
  readonly descricao: string | null;
  readonly quantidade: string | null;
  readonly proventos: string | null;
  readonly descontos: string | null;
}

/** A rubrica com o valor com sinal; `undefined` se a linha não tem provento nem desconto. */
export function rubricaLiquida(rubrica: RubricaLida, linha: number): RubricaLiquida | undefined {
  if (rubrica.proventos === null && rubrica.descontos === null) return undefined;
  if (rubrica.codigo === null) throw new Error(`Rubrica sem código na linha ${linha}`);
  return {
    linha,
    codigo: rubrica.codigo,
    descricao: rubrica.descricao ?? undefined,
    quantidade: rubrica.quantidade === null ? undefined : leValor(rubrica.quantidade),
    valor: (rubrica.proventos === null ? 0n : leValor(rubrica.proventos))
      - (rubrica.descontos === null ? 0n : leValor(rubrica.descontos)),
  };
}
