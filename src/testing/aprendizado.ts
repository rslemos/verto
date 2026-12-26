import { signal } from "@angular/core";
import type { Aprendizado } from "../angular/app/previsao-informe/aprendizado";
import { treina } from "../angular/app/previsao-informe/treino";
import type { Exemplo } from "../angular/app/previsao-informe/treino";

/** O treino sem Web Worker: o builder de testes do Angular não serve o bundle do worker. */
export class AprendizadoSemWorker implements Aprendizado {
  treina(exemplos: readonly Exemplo[]) {
    return signal(new Map(treina(exemplos)));
  }
}
