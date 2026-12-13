import type { Signal } from "@angular/core";
import type { Type } from "@angular/core";
import type { WritableSignal } from "@angular/core";
import type { Texto } from "../pdf/pdf";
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
  /** spike(#21): onde o estêncil viu os rótulos do documento. O final recebe as marcas do vencedor. */
  marcas(extraido: D): Marcas;
  /** Carrega o form do estêncil só quando ele é usado: o form não entra no pacote inicial do app. */
  formulario(): Promise<Type<Formulario<D, C>>>;
  salva(arquivo: File, extraido: D, complemento: C): Promise<void>;
}

/** spike(#21): as caixas dos rótulos do documento, como o estêncil vencedor as viu. */
export interface Marcas {
  readonly rotulos: readonly Texto[];
}

/**
 * spike(#21): o estêncil escolhido pela importação, fora da lista: o zero no modo normal, a ofuscadora no modo
 * ofuscar. O final vê o documento depois dos outros, com as marcas do vencedor.
 * - Sem vencedor, o final tem que ficar com o arquivo.
 * - Com vencedor, o final pode ficar com o arquivo ou deixá-lo com o vencedor.
 */
export interface Final<D extends DadosExtraidos = DadosExtraidos, C extends object = object>
  extends Omit<Estencil<D, C>, "tentaExtrair" | "marcas"> {
  tentaExtrair(documento: Documento, vencedor: undefined): Promise<D>;
  tentaExtrair(documento: Documento, vencedor: Marcas): Promise<D | undefined>;
}

/**
 * O contrato de todo form de estêncil: mostra o extraído e entrega o complemento editado pelo usuário.
 * No form, o extraido é um input, e o complemento é um model. O contrato usa Signal e WritableSignal por causa da
 * lista de estênceis. Essa lista mistura estênceis com extraídos diferentes. Com InputSignal e ModelSignal, o
 * TypeScript recusaria o form de um extraído específico no lugar do form de um extraído qualquer.
 */
export interface Formulario<D extends DadosExtraidos, C extends object> {
  readonly extraido: Signal<D>;
  readonly complemento: WritableSignal<C>;
}
