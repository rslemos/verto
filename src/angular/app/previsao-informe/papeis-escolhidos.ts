import { inject } from "@angular/core";
import { Injectable } from "@angular/core";
import { signal } from "@angular/core";
import type { CanActivateFn } from "@angular/router";
import { Router } from "@angular/router";
import type { Papel } from "./entrada";

/** O papel de cada ano, escolhido na entrada. A matriz usa os papéis; na volta à entrada, eles continuam escolhidos. */
@Injectable({ providedIn: "root" })
export class PapeisEscolhidos {
  readonly papeis = signal<ReadonlyMap<number, Papel>>(new Map());
}

/** A matriz só abre com os papéis escolhidos. Sem eles, como depois de recarregar a janela, abre a entrada. */
export const comPapeis: CanActivateFn = () =>
  inject(PapeisEscolhidos).papeis().size > 0 || inject(Router).parseUrl("/informe");
