import { inject } from "@angular/core";
import { Injectable } from "@angular/core";
import { Router } from "@angular/router";
import type { Janelas } from "../angular/app/util/janelas";

/**
 * As janelas do outro lado da fronteira, todas numa só: abrir uma janela navega até a URL dela, e fechar a janela volta
 * à inicial, como se o usuário voltasse à janela de onde partiu.
 */
@Injectable()
export class JanelasFalsas implements Janelas {
  private readonly router = inject(Router);
  /** As URLs abertas, em ordem. */
  readonly abertas: string[] = [];
  /** Quantas vezes uma janela fechou. */
  fechadas = 0;

  abre(url: string): void {
    this.abertas.push(url);
    void this.router.navigateByUrl(url);
  }

  fecha(): void {
    this.fechadas++;
    void this.router.navigateByUrl("/");
  }
}
