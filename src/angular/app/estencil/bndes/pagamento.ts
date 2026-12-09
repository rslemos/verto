import type { Documento } from "../documento";
import type { DadosExtraidos } from "../estencil";
import type { Estencil } from "../estencil";

export interface DadosExtraidosPagamentoBndes extends DadosExtraidos {
  readonly estencilId: "pagamento-bndes";
}

/** Demonstrativo de pagamento do BNDES, exceto férias, que têm outro formulário. */
export class EstencilPagamentoBndes implements Estencil<DadosExtraidosPagamentoBndes> {
  readonly id = "pagamento-bndes" as const;

  async tentaExtrair(_documento: Documento): Promise<DadosExtraidosPagamentoBndes | undefined> {
    return undefined;
  }
}
