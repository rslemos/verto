import { inject } from "@angular/core";
import { Injectable } from "@angular/core";
import type { CanActivateFn } from "@angular/router";
import { Router } from "@angular/router";
import { Janelas } from "../util/janelas";

/**
 * Leva os arquivos escolhidos pelo usuário à importação, numa janela nova. O `File` não atravessa o processo do
 * Electron: os arquivos vão de uma janela à outra por um `BroadcastChannel`, de nome sorteado para que duas entregas
 * ao mesmo tempo não se misturem.
 */
@Injectable({ providedIn: "root" })
export class Entrega {
  private readonly janelas = inject(Janelas);

  /** Abre a janela da importação e, quando ela avisa que está pronta, entrega os arquivos. */
  async entrega(arquivos: readonly File[]): Promise<void> {
    const nome = crypto.randomUUID();
    const canal = new BroadcastChannel(nome);
    const pronta = proximaMensagem(canal);
    this.janelas.abre(`/importacao?entrega=${nome}`);
    await pronta;
    canal.postMessage(arquivos);
    canal.close();
  }

  /** Avisa a janela de origem que esta está pronta, e recebe os arquivos. */
  async recebe(nome: string): Promise<readonly File[]> {
    const canal = new BroadcastChannel(nome);
    const chegada = proximaMensagem(canal);
    canal.postMessage("pronta");
    const arquivos = await chegada;
    canal.close();
    if (!Array.isArray(arquivos) || !arquivos.every((arquivo: unknown): arquivo is File => arquivo instanceof File))
      throw new Error("a entrega não trouxe arquivos");
    return arquivos;
  }
}

function proximaMensagem(canal: BroadcastChannel): Promise<unknown> {
  return new Promise(chega => canal.addEventListener("message", ({ data }) => chega(data), { once: true }));
}

/** A importação só abre com uma entrega: sem ela (ao recarregar a janela, por exemplo), a janela volta à inicial. */
export const comEntrega: CanActivateFn = rota =>
  rota.queryParamMap.has("entrega") || inject(Router).parseUrl("/");
