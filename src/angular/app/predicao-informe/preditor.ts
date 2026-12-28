import { Injectable } from "@angular/core";
import { signal } from "@angular/core";
import type { CampoDoInforme } from "../informe-rendimentos-irpf/campo";
import type { CampoPredito } from "./predicao";
import type { Papel } from "./predicao";
import type { PedidoDePredicao } from "./protocolo";
import type { RespostaDePredicao } from "./protocolo";
import type { SomasDoAno } from "./somas";

/** Um aprendizado em andamento: cada campo aparece assim que fica pronto. */
export class Andamento {
  private readonly _neutros = signal<readonly (readonly string[])[]>([]);
  /** Os grupos neutros achados nos anos em Explicar. */
  readonly neutros = this._neutros.asReadonly();
  private readonly _campos = signal<readonly CampoPredito[]>([]);
  /** Os campos já aprendidos, na ordem do informe. */
  readonly campos = this._campos.asReadonly();
  private readonly _tempos = signal<ReadonlyMap<CampoDoInforme, number>>(new Map());
  /** Quanto o aprendizado de cada campo levou, em milissegundos. */
  readonly tempos = this._tempos.asReadonly();
  private readonly _terminou = signal(false);
  readonly terminou = this._terminou.asReadonly();

  constructor(private readonly encerra: () => void) {}

  recebe(resposta: RespostaDePredicao): void {
    switch (resposta.tipo) {
      case "neutros":
        this._neutros.set(resposta.neutros);
        break;
      case "campo":
        this._campos.update(campos => [...campos, resposta.campo]);
        this._tempos.update(tempos => new Map(tempos).set(resposta.campo.campo, resposta.ms));
        break;
      case "fim":
        this._terminou.set(true);
        this.encerra();
    }
  }

  /** Abandona o aprendizado: o que falta não chega mais. */
  para(): void {
    this.encerra();
  }
}

/**
 * O aprendizado num Web Worker: a tela segue viva enquanto a busca roda.
 * Por que serviço? O worker é API do navegador. O serviço a deixa num lugar só.
 */
@Injectable({ providedIn: "root" })
export class Preditor {
  prediz(somas: readonly SomasDoAno[], papeis: ReadonlyMap<number, Papel>): Andamento {
    const worker = new Worker(new URL("./predicao.worker", import.meta.url), { type: "module" });
    const andamento = new Andamento(() => worker.terminate());
    worker.addEventListener("message", ({ data }: MessageEvent<RespostaDePredicao>) => andamento.recebe(data));
    const pedido: PedidoDePredicao = { somas, papeis };
    worker.postMessage(pedido);
    return andamento;
  }
}
