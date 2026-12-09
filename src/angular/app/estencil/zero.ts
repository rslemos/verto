import type { Documento } from "./documento";
import type { DadosExtraidos } from "./estencil";
import type { Estencil } from "./estencil";

export interface DadosExtraidosEstencilZero extends DadosExtraidos {
  readonly estencilId: "zero";
}

export class EstencilZero implements Estencil<DadosExtraidosEstencilZero> {
  readonly id = "zero" as const;

  // aceita qualquer arquivo, mas sem nenhum indício: perde para qualquer estêncil que reconheça
  async tentaExtrair(_documento: Documento): Promise<DadosExtraidosEstencilZero> {
    return { estencilId: "zero", confianca: 0 };
  }
}
