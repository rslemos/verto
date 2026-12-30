/// <reference lib="webworker" />
import { treina } from "./treino";
import type { PedidoDeTreino } from "./treinador";

addEventListener("message", ({ data: { exemplos, campo } }: MessageEvent<PedidoDeTreino>) =>
  postMessage(treina(exemplos, campo)));
