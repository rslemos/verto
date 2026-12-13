import type { Documento } from "./documento";
import type { DadosExtraidos } from "./estencil";
import type { Substituto } from "./estencil";

export interface DadosExtraidosEstencilZero extends DadosExtraidos {
  readonly estencilId: "zero";
}

export class EstencilZero implements Substituto<DadosExtraidosEstencilZero> {
  readonly id = "zero" as const;

  // só vê o arquivo que nenhum estêncil reconheceu, e não tem nenhum indício sobre ele
  async tentaExtrair(_documento: Documento): Promise<DadosExtraidosEstencilZero> {
    return { estencilId: "zero", confianca: 0 };
  }
}
