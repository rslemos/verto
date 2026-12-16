import { Directive } from "@angular/core";
import { ViewContainerRef } from "@angular/core";
import { effect } from "@angular/core";
import { inject } from "@angular/core";
import { input } from "@angular/core";
import type { Ficha } from "./ficha";

/**
 * Apresenta, no lugar da diretiva, o form da ficha. Uso: <ng-container [appFicha]="ficha"/>.
 * Por que diretiva, e não componente (<app-ficha [ficha]="ficha"/>)? O componente deixaria o próprio elemento em volta
 * do form. Com a diretiva num ng-container, o form fica direto no lugar, sem nenhum elemento no meio.
 */
@Directive({ selector: "[appFicha]" })
export class ApresentaFicha {
  readonly appFicha = input.required<Ficha>();
  private readonly lugar = inject(ViewContainerRef);

  constructor() {
    effect(onCleanup => {
      const ficha = this.appFicha();
      // o form da ficha anterior pode chegar depois da troca de ficha: ele é descartado
      const descarte = new AbortController();
      onCleanup(() => descarte.abort());
      this.lugar.clear();
      void ficha.apresenta(this.lugar, descarte.signal);
    });
  }
}
