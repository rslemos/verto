import { ApplicationRef } from "@angular/core";
import { inject } from "@angular/core";
import { Injectable } from "@angular/core";

/**
 * Muda a tela com a transição do navegador (View Transitions): cada elemento com `view-transition-name` sai do lugar
 * e do tamanho antigos e vai ao lugar e ao tamanho novos, e o resto da tela troca num esmaecimento.
 * Por que serviço? A transição é API do navegador. O serviço a deixa num lugar só.
 */
@Injectable({ providedIn: "root" })
export class Transicao {
  private readonly app = inject(ApplicationRef);

  /**
   * Faz a mudança dentro da transição. O tipo dá nome à transição: o CSS escolhe a animação de cada tipo com
   * `:active-view-transition-type(tipo)`. A transição seguinte interrompe esta, mas a mudança vale.
   */
  async muda(tipo: string, mudanca: () => void): Promise<void> {
    const transicao = document.startViewTransition({
      update: () => {
        mudanca();
        // o navegador tira o retrato da tela nova logo depois: a mudança tem que estar no DOM
        this.app.tick();
      },
      types: [tipo],
    });
    // a transição interrompida antes de começar recusa o ready; a mudança vale assim mesmo
    transicao.ready.catch(() => undefined);
    await transicao.updateCallbackDone;
  }
}
