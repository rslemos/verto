import { Injectable } from "@angular/core";
import type { CampoDoInforme } from "../informe-rendimentos-irpf/campo";
import { Summation } from "../subset-sum/summation";
import type { Exemplo } from "./treino";

// a mensagem do worker copia só os dados: a soma chega sem os métodos
type Copiada = Pick<Summation<string>, "negative" | "terms">;

/**
 * O treino num Web Worker: a busca leva segundos, e na thread da tela a janela congelaria enquanto ela roda.
 * Por que serviço? O worker é API do navegador, e fica num lugar só; o teste troca por um treino sem worker.
 */
@Injectable({ providedIn: "root" })
export class Aprendizado {
  treina(exemplos: readonly Exemplo[]): Promise<ReadonlyMap<CampoDoInforme, readonly Summation<string>[]>> {
    const worker = new Worker(new URL("./treino.worker", import.meta.url), { type: "module" });
    return new Promise((resolve, reject) => {
      worker.addEventListener("message", ({ data }: MessageEvent<ReadonlyMap<CampoDoInforme, readonly Copiada[]>>) => {
        resolve(new Map([...data].map(([campo, somas]) => [campo, somas.map(s => new Summation(s.negative, s.terms))])));
      });
      worker.addEventListener("error", ({ message }) => {
        worker.terminate();
        reject(new Error(message));
      });
      worker.postMessage(exemplos);
    });
  }
}
