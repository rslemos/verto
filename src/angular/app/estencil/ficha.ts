import { inputBinding } from "@angular/core";
import { signal } from "@angular/core";
import { twoWayBinding } from "@angular/core";
import type { ViewContainerRef } from "@angular/core";
import type { Badge } from "./estencil";
import type { DadosExtraidos } from "./estencil";
import type { Estencil } from "./estencil";
import type { Formulario } from "./estencil";

/** O documento lido, à espera do usuário. O App vê a ficha sem saber o tipo do extraído nem o do complemento. */
export interface Ficha {
  readonly badge: Badge;
  /** Põe o form do estêncil no lugar dado, ligado ao extraído e ao complemento. */
  apresenta(lugar: ViewContainerRef): Promise<void>;
  /** Salva o arquivo com o extraído e com o complemento editado pelo usuário. */
  salva(arquivo: File): Promise<void>;
}

/**
 * Abre a ficha do extraído, com o complemento inicial do estêncil.
 * Este é o único lugar onde o extraído e o complemento se encontram.
 */
export function abreFicha<D extends DadosExtraidos, C extends object>(
  // spike(#21): a ficha não usa o tentaExtrair nem as marcas, e assim aceita também o final
  estencil: Omit<Estencil<D, C>, "tentaExtrair" | "marcas">,
  extraido: D,
): Ficha {
  const complemento = signal(estencil.complementoInicial());
  return {
    badge: estencil.badge,
    async apresenta(lugar) {
      lugar.createComponent(await estencil.formulario(), {
        bindings: [
          inputBinding("extraido" satisfies keyof Formulario<D, C>, () => extraido),
          twoWayBinding("complemento" satisfies keyof Formulario<D, C>, complemento),
        ],
      });
    },
    salva: arquivo => estencil.salva(arquivo, extraido, complemento()),
  };
}
