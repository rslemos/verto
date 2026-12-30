import { Injectable } from "@angular/core";
import { Observable } from "rxjs";
import type { CampoDoInforme } from "../informe-rendimentos-irpf/campo";
import type { Aprendizado } from "./aprendizado";
import type { Exemplo } from "./treino";

/** O que o worker recebe. */
export interface PedidoDeTreino {
  readonly exemplos: readonly Exemplo[];
  readonly campo: CampoDoInforme;
}

/** O que se observa durante o treino de um campo; o último evento é o aprendizado. */
export type EventoDoTreino =
  | { readonly tipo: "aprendendo" }
  | Aprendizado;

/** O treino num Web Worker. A busca leva segundos: na thread da tela, congelaria a janela. */
@Injectable({ providedIn: "root" })
export class Treinador {
  /** Os eventos do treino de um campo, num worker só dele. Desfazer a inscrição encerra o worker. */
  treina(exemplos: readonly Exemplo[], campo: CampoDoInforme): Observable<EventoDoTreino> {
    return new Observable(saida => {
      saida.next({ tipo: "aprendendo" });
      const worker = new Worker(new URL("./treino.worker", import.meta.url), { type: "module" });
      worker.addEventListener("message", ({ data }: MessageEvent<Aprendizado>) => {
        saida.next(data);
        saida.complete();
      });
      const pedido: PedidoDeTreino = { exemplos, campo };
      worker.postMessage(pedido);
      return () => worker.terminate();
    });
  }
}
