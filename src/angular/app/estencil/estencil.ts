import type { InputSignal } from "@angular/core";
import type { ModelSignal } from "@angular/core";
import type { Documento } from "./documento";

export interface DadosExtraidos {
  readonly estencilId: string;
  /** De 0 a 1: o quanto o arquivo parece ser do tipo do estêncil. */
  readonly confianca: number;
}

/** Quem leu o arquivo, como aparece no cabeçalho da confirmação: o texto, e o ícone só com o seu texto alternativo. */
export type Badge =
  | { readonly texto: string }
  | { readonly texto: string; readonly icone: string; readonly alt: string };

/**
 * Reconhece um tipo de documento, extrai os dados dele e os salva.
 * - `D`: os dados extraídos do documento.
 * - `C`: o complemento, isto é, as informações extras dadas pelo usuário.
 */
export interface Estencil<D extends DadosExtraidos = DadosExtraidos, C extends object = object> {
  readonly id: D["estencilId"];
  readonly badge: Badge;
  tentaExtrair(documento: Documento): Promise<D | undefined>;
  /** O complemento mostrado pelo form antes de o usuário mexer. */
  complementoInicial(): C;
  salva(arquivo: File, extraido: D, complemento: C): Promise<void>;
}

/** Fica com o arquivo que nenhum estêncil reconhece: por isso reconhece qualquer um. */
export interface Substituto<D extends DadosExtraidos = DadosExtraidos, C extends object = object>
  extends Estencil<D, C> {
  tentaExtrair(documento: Documento): Promise<D>;
}

/** O contrato de todo form de estêncil: mostra o extraído e entrega o complemento editado pelo usuário. */
export interface Formulario<D extends DadosExtraidos, C extends object> {
  readonly extraido: InputSignal<D>;
  readonly complemento: ModelSignal<C>;
}
