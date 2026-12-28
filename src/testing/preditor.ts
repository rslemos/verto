import { Injectable } from "@angular/core";
import type { Papel } from "../angular/app/predicao-informe/predicao";
import { Andamento } from "../angular/app/predicao-informe/preditor";
import type { Preditor } from "../angular/app/predicao-informe/preditor";
import { respostas } from "../angular/app/predicao-informe/protocolo";
import type { SomasDoAno } from "../angular/app/predicao-informe/somas";

/**
 * O aprendizado na própria thread, sem Web Worker. O builder de testes do Angular não serve o bundle do worker:
 * a URL dele cai ao lado do spec, onde não há nada.
 *
 * Cada resposta chega numa tarefa à parte, como as mensagens do worker: a tela mostra o andamento entre elas.
 */
@Injectable()
export class PreditorNaMesmaThread implements Preditor {
  prediz(somas: readonly SomasDoAno[], papeis: ReadonlyMap<number, Papel>): Andamento {
    let parado = false;
    const andamento = new Andamento(() => parado = true);
    const fila = respostas({ somas, papeis });
    const proxima = () => {
      if (parado) return;
      const { done, value } = fila.next();
      if (done) return;
      andamento.recebe(value);
      setTimeout(proxima);
    };
    setTimeout(proxima);
    return andamento;
  }
}
