import type { NomeDoTotal } from "../../pagamento-bndes/pagamento";
import type { TotaisLiquidos } from "../../pagamento-bndes/pagamento";
import { leValor } from "./leitura";

/** Lê os totais em centavos; o total não lido (`null`) fica de fora. */
export function leTotais(textos: { readonly [N in NomeDoTotal]?: string | null }): TotaisLiquidos {
  return Object.fromEntries(
    Object.entries(textos).flatMap(([nome, texto]) => texto === null ? [] : [[nome, leValor(texto)]]),
  );
}
