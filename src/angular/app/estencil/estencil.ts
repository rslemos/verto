export interface DadosExtraidos {
  readonly estencilId: string;
  /** De 0 a 1: o quanto o arquivo parece ser do tipo do estêncil. */
  readonly confianca: number;
}

export interface Estencil<D extends DadosExtraidos = DadosExtraidos> {
  readonly id: D["estencilId"];
  tentaExtrair(file: File): Promise<D | undefined>;
}
