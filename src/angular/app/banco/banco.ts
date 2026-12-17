import { Injectable } from "@angular/core";
import { InjectionToken } from "@angular/core";
import { inject } from "@angular/core";
import { Title } from "@angular/platform-browser";

/** O banco aberto, o mesmo em todas as janelas. */
export const BANCO = new InjectionToken<string>("banco", { factory: () => window.api.banco });

/** Na produção as janelas não dizem nada; fora dela, sempre dizem o banco. */
export const PRODUCAO = "verto";

// Um título só, de quem quer que o mude (rota ou caso de uso), sempre com o banco.
@Injectable()
export class TituloComBanco extends Title {
  private readonly banco = inject(BANCO);

  override setTitle(titulo: string): void {
    super.setTitle(this.banco === PRODUCAO ? titulo : `${titulo} — ${this.banco}`);
  }
}
