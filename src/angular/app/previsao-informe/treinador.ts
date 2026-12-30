import { Injectable } from "@angular/core";
import { Observable } from "rxjs";
import { CAMPOS } from "../informe-rendimentos-irpf/campo";
import type { CampoDoInforme } from "../informe-rendimentos-irpf/campo";
import type { Aprendizado } from "./aprendizado";
import type { Andamento } from "./treino";
import type { Exemplo } from "./treino";

/** O que o worker recebe. */
export interface PedidoDeTreino {
  readonly exemplos: readonly Exemplo[];
  readonly campo: CampoDoInforme;
}

/** O que se observa durante o treino de um campo: o andamento e, por último, o aprendizado. */
export type EventoDoTreino =
  | ({ readonly tipo: "aprendendo" } & Andamento)
  | Aprendizado;

/** O treino num Web Worker. A busca leva segundos: na thread da tela, congelaria a janela. */
@Injectable({ providedIn: "root" })
export class Treinador {
  /** Os eventos do treino de um campo, num worker só dele. Desfazer a inscrição encerra o worker. */
  treina(exemplos: readonly Exemplo[], campo: CampoDoInforme): Observable<EventoDoTreino> {
    return new Observable(saida => {
      saida.next({ tipo: "aprendendo", sinal: CAMPOS[campo].sinal, progresso: 0 });
      const worker = new Worker(new URL("./treino.worker", import.meta.url), { type: "module" });
      worker.addEventListener("message", ({ data }: MessageEvent<EventoDoTreino>) => {
        saida.next(data);
        if (data.tipo !== "aprendendo") saida.complete();
      });
      const pedido: PedidoDeTreino = { exemplos, campo };
      worker.postMessage(pedido);
      return () => worker.terminate();
    });
  }
}
