export interface DadosExtraidos {
  readonly estencilId: string;
}

export interface Estencil<D extends DadosExtraidos = DadosExtraidos> {
  readonly id: D["estencilId"];
  reconhece(file: File): Promise<boolean>;
  extrai(file: File): Promise<D>;
}
