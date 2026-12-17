import { inject } from "@angular/core";
import { Injectable } from "@angular/core";
import type { CanActivateFn } from "@angular/router";
import { Router } from "@angular/router";

/** Leva os arquivos escolhidos pelo usuário à importação. */
@Injectable({ providedIn: "root" })
export class Entrega {
  private readonly router = inject(Router);

  /** Abre a importação com os arquivos. Eles vão no `state` da navegação. */
  async entrega(arquivos: readonly File[]): Promise<void> {
    await this.router.navigate(["/importacao"], { state: { arquivos } });
  }

  /** Os arquivos da navegação em curso; `undefined` se ela não trouxe arquivos. */
  recebe(): readonly File[] | undefined {
    const arquivos: unknown = this.router.currentNavigation()?.extras.state?.["arquivos"];
    if (!Array.isArray(arquivos) || !arquivos.every((arquivo: unknown): arquivo is File => arquivo instanceof File))
      return undefined;
    return arquivos;
  }
}

/** A importação só abre com arquivos: sem eles (ao recarregar a janela, por exemplo), a janela volta à inicial. */
export const comArquivos: CanActivateFn = () =>
  inject(Entrega).recebe() !== undefined || inject(Router).parseUrl("/");
