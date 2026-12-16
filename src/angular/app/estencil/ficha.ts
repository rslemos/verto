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
import type { Nome } from "./estencil";

/** O documento lido, à espera do usuário. O App vê a ficha sem saber o tipo do extraído nem o do complemento. */
export interface Ficha {
  readonly estencilId: string;
  readonly badge: Badge;
  readonly nome: Nome;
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
 * O uso de um estêncil ao longo de um lote. A sessão guarda o último complemento salvo: a próxima ficha do mesmo
 * estêncil abre com ele. Só a primeira ficha abre com o complemento inicial do estêncil.
 */
export class Sessao<D extends DadosExtraidos = DadosExtraidos, C extends object = object> {
  private ultimoSalvo: C | undefined;

  // sem o tentaExtrair, que a ficha não usa: assim o final também tem a sua sessão
  constructor(private readonly estencil: Omit<Estencil<D, C>, "tentaExtrair">) {}

  /**
   * Abre a ficha do extraído. Este é o único lugar onde o extraído e o complemento se encontram.
   * A ficha lê o documento (o PDF para o form) sem fechá-lo: quem abriu o documento o fecha.
   */
  abreFicha(extraido: D, documento: Documento): Ficha {
    const estencil = this.estencil;
    const complemento = signal(this.ultimoSalvo ?? estencil.complementoInicial());
    return {
      estencilId: estencil.id,
      badge: estencil.badge,
      nome: estencil.nome,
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
      salva: async () => {
        const salvo = complemento();
        await estencil.salva(documento, extraido, salvo);
        this.ultimoSalvo = salvo;
      },
      podeSalvar: computed(() => estencil.podeSalvar?.(extraido, complemento()) ?? true),
    };
  }
}
