import type { DadosExtraidos } from "./estencil";
import type { Estencil } from "./estencil";

export interface DadosExtraidosEstencilZero extends DadosExtraidos {
  readonly estencilId: "zero";
}

export class EstencilZero implements Estencil<DadosExtraidosEstencilZero> {
  readonly id = "zero" as const;

  async reconhece(_file: File): Promise<boolean> {
    return true;
  }

  async extrai(_file: File): Promise<DadosExtraidosEstencilZero> {
    return { estencilId: "zero" };
  }
}
