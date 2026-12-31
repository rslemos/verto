/// <reference lib="webworker" />
import { treina } from "./treino";
import type { Andamento } from "./treino";
import type { EventoDoTreino } from "./treinador";
import type { PedidoDeTreino } from "./treinador";

function avisa(evento: EventoDoTreino): void {
  postMessage(evento);
}

addEventListener("message", ({ data: { exemplos, campo } }: MessageEvent<PedidoDeTreino>) => {
  // um aviso a cada 1%: avisar mais vezes só encheria a fila de mensagens
  let avisado: Andamento = { sinal: "positivo", progresso: 0 };
  avisa(treina(exemplos, campo, andamento => {
    if (andamento.sinal === avisado.sinal && andamento.progresso < avisado.progresso + 0.01) return;
    avisado = andamento;
    avisa({ tipo: "aprendendo", ...andamento });
  }));
});
