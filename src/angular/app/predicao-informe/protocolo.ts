import type { CampoPredito } from "./predicao";
import { aprendizado } from "./predicao";
import type { Papel } from "./predicao";
import type { SomasDoAno } from "./somas";

// sem nada de Angular: o worker usa este módulo, e o teste também, sem worker

/** O que vai ao worker: as somas e o papel de cada ano. */
export interface PedidoDePredicao {
  readonly somas: readonly SomasDoAno[];
  readonly papeis: ReadonlyMap<number, Papel>;
}

/** O que volta do worker, nesta ordem: os grupos neutros, cada campo assim que fica pronto, e o fim. */
export type RespostaDePredicao =
  | { readonly tipo: "neutros"; readonly neutros: readonly (readonly string[])[] }
  /** `ms`: quanto o aprendizado do campo levou */
  | { readonly tipo: "campo"; readonly campo: CampoPredito; readonly ms: number }
  | { readonly tipo: "fim" };

/** As respostas a um pedido, uma de cada vez: a próxima só é calculada quando quem lê pede. */
export function* respostas({ somas, papeis }: PedidoDePredicao): Generator<RespostaDePredicao> {
  const { neutros, campos } = aprendizado(somas, papeis);
  yield { tipo: "neutros", neutros };
  // o gerador só aprende o campo seguinte quando o laço pede: o tempo entre dois campos é o tempo do campo
  let inicio = performance.now();
  for (const campo of campos) {
    yield { tipo: "campo", campo, ms: performance.now() - inicio };
    inicio = performance.now();
  }
  yield { tipo: "fim" };
}
