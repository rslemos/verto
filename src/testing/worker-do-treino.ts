import type { PedidoDeTreino } from "../angular/app/previsao-informe/treinador";
import { treina } from "../angular/app/previsao-informe/treino";

/** O Web Worker do treino, na própria thread: o builder de testes do Angular não serve o bundle do worker. */
export class WorkerDoTreino extends EventTarget {
  /** Quantos workers nasceram e ainda não foram encerrados. */
  static vivos = 0;

  constructor() {
    super();
    WorkerDoTreino.vivos++;
  }

  postMessage({ exemplos, campo }: PedidoDeTreino): void {
    this.dispatchEvent(new MessageEvent("message", { data: treina(exemplos, campo) }));
  }

  terminate(): void {
    WorkerDoTreino.vivos--;
  }
}

/** O worker de uma busca que não termina. */
export class WorkerSemFim extends WorkerDoTreino {
  override postMessage(): void {}
}
