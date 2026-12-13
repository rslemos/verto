import type { Documento } from "./documento";

export interface DadosExtraidos {
  readonly estencilId: string;
  /** De 0 a 1: o quanto o arquivo parece ser do tipo do estêncil. */
  readonly confianca: number;
}

export interface Estencil<D extends DadosExtraidos = DadosExtraidos> {
  readonly id: D["estencilId"];
  tentaExtrair(documento: Documento): Promise<D | undefined>;
}

/** Fica com o arquivo que nenhum estêncil reconhece: por isso reconhece qualquer um. */
export interface Substituto<D extends DadosExtraidos = DadosExtraidos> extends Estencil<D> {
  tentaExtrair(documento: Documento): Promise<D>;
}
