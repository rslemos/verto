/// <reference lib="webworker" />
import type { PedidoDePredicao } from "./protocolo";
import { respostas } from "./protocolo";

// a busca é longa: fora da thread da tela, a janela não congela enquanto ela roda
addEventListener("message", ({ data }: MessageEvent<PedidoDePredicao>) => {
  for (const resposta of respostas(data)) postMessage(resposta);
});
