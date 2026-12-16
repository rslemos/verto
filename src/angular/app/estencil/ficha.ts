import { computed } from "@angular/core";
import { inputBinding } from "@angular/core";
import type { Signal } from "@angular/core";
import { signal } from "@angular/core";
import { twoWayBinding } from "@angular/core";
import type { ViewContainerRef } from "@angular/core";
import { SemCaixa } from "../confirmation/sem-caixa";
import type { Documento } from "./documento";
import type { Badge } from "./estencil";
import type { DadosExtraidos } from "./estencil";
import type { Estencil } from "./estencil";
import type { Formulario } from "./estencil";
import type { Impedimento } from "./estencil";

/** O documento lido, à espera do usuário. O App vê a ficha sem saber o tipo do extraído nem o do complemento. */
export interface Ficha {
  readonly badge: Badge;
  /**
   * Põe o form do estêncil no lugar dado, ligado ao extraído e ao complemento.
   * O form chega depois de carregado. Com o `descarte` acionado antes da chegada, o form não entra no lugar.
   */
  apresenta(lugar: ViewContainerRef, descarte: AbortSignal): Promise<void>;
  /** Salva o documento com o extraído e com o complemento editado pelo usuário. */
  salva(): Promise<void>;
  /** `true` se o estêncil aceita salvar o complemento como está; senão, o impedimento. */
  readonly podeSalvar: Signal<true | Impedimento>;
}

/**
 * Abre a ficha do extraído, com o complemento inicial do estêncil.
 * Este é o único lugar onde o extraído e o complemento se encontram.
 * A ficha lê o documento (o PDF para o form) sem fechá-lo: quem abriu o documento o fecha.
 */
export function abreFicha<D extends DadosExtraidos, C extends object>(
  // sem o tentaExtrair, que a ficha não usa: assim o final também abre a própria ficha
  estencil: Omit<Estencil<D, C>, "tentaExtrair">,
  extraido: D,
  documento: Documento,
): Ficha {
  const complemento = signal(estencil.complementoInicial());
  return {
    badge: estencil.badge,
    async apresenta(lugar, descarte) {
      const [formulario, pdf] = await Promise.all([estencil.formulario(), documento.comoPdf()]);
      if (descarte.aborted) return;
      lugar.createComponent(formulario, {
        directives: [SemCaixa],
        bindings: [
          inputBinding("pdf" satisfies keyof Formulario<D, C>, () => pdf),
          inputBinding("extraido" satisfies keyof Formulario<D, C>, () => extraido),
          twoWayBinding("complemento" satisfies keyof Formulario<D, C>, complemento),
        ],
      });
    },
    salva: () => estencil.salva(documento, extraido, complemento()),
    podeSalvar: computed(() => estencil.podeSalvar?.(extraido, complemento()) ?? true),
  };
}
