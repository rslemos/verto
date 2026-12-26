import { Injectable } from "@angular/core";
import { signal } from "@angular/core";
import type { Signal } from "@angular/core";
import type { CampoDoInforme } from "../informe-rendimentos-irpf/campo";
import { Summation } from "../subset-sum/summation";
import { TODOS_OS_CAMPOS } from "./treino";
import type { Exemplo } from "./treino";

// a mensagem do worker copia só os dados: a soma chega sem os métodos
type Copiada = Pick<Summation<string>, "negative" | "terms">;

/** As somas aprendidas de cada campo, da melhor para a pior, na ordem do informe; `undefined` no campo em aprendizado. */
export type SomasAprendidas = ReadonlyMap<CampoDoInforme, readonly Summation<string>[] | undefined>;

/** Um aprendizado em andamento: as somas, que chegam aos poucos, e como parar a busca antes do fim. */
export interface EmAndamento {
  readonly somas: Signal<SomasAprendidas>;
  abandona(): void;
}

/**
 * O treino num Web Worker: a busca leva segundos, e na thread da tela a janela congelaria enquanto ela roda.
 * Por que serviço? O worker é API do navegador, e fica num lugar só; o teste troca por um treino sem worker.
 */
@Injectable({ providedIn: "root" })
export class Aprendizado {
  /** Começa o treino, e já devolve o andamento: todo campo em aprendizado, até chegarem as somas dele. */
  treina(exemplos: readonly Exemplo[]): EmAndamento {
    const aprendidas = signal<SomasAprendidas>(new Map(TODOS_OS_CAMPOS.map(campo => [campo, undefined])));
    const worker = new Worker(new URL("./treino.worker", import.meta.url), { type: "module" });
    worker.addEventListener("message", ({ data }: MessageEvent<readonly [CampoDoInforme, readonly Copiada[]]>) => {
      const [campo, somas] = data;
      aprendidas.update(antes => new Map([...antes, [campo, somas.map(s => new Summation(s.negative, s.terms))]]));
    });
    worker.postMessage(exemplos);
    return { somas: aprendidas.asReadonly(), abandona: () => worker.terminate() };
  }
}
