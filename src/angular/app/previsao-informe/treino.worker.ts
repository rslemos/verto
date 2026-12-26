/// <reference lib="webworker" />
import { treina } from "./treino";
import type { Exemplo } from "./treino";

addEventListener("message", ({ data: exemplos }: MessageEvent<readonly Exemplo[]>) => {
  for (const aprendido of treina(exemplos)) postMessage(aprendido);
  close();
});
