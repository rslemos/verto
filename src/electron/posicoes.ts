import type { BrowserWindow } from "electron";
import type { Rectangle } from "electron";
import { app } from "electron";
import { screen } from "electron";
import { readFileSync } from "node:fs";
import { writeFileSync } from "node:fs";
import * as path from "node:path";

interface Posicao {
  readonly bounds: Rectangle;
  readonly maximizada: boolean;
}

type Posicoes = Partial<Record<string, Posicao>>;

// Arquivo descartável, no diretório do banco: apagá-lo só devolve as janelas ao tamanho padrão.
function arquivo(): string {
  return path.join(app.getPath("userData"), "janelas.json");
}

function le(): Posicoes {
  try {
    return JSON.parse(readFileSync(arquivo(), "utf8")) as Posicoes;
  } catch {
    return {};
  }
}

function grava(rota: string, posicao: Posicao): void {
  writeFileSync(arquivo(), JSON.stringify({ ...le(), [rota]: posicao }, null, 2));
}

// Um monitor desligado desde a última vez deixaria a janela fora de qualquer tela.
function aparece({ x, y, width, height }: Rectangle): boolean {
  return screen.getAllDisplays().some(({ workArea: a }) =>
    x < a.x + a.width && a.x < x + width && y < a.y + a.height && a.y < y + height);
}

/**
 * Põe a janela onde a última janela da mesma rota estava ao fechar; sem registro, usa o padrão.
 * Ao fechar, a janela registra onde estava. Várias janelas da mesma rota: vale a última que fechou.
 */
export function posiciona(win: BrowserWindow, rota: string, padrao: () => void): void {
  const salva = le()[rota];
  if (salva && aparece(salva.bounds)) {
    win.setBounds(salva.bounds);
    if (salva.maximizada) win.maximize();
  } else {
    padrao();
  }
  win.on("close", () => grava(rota, { bounds: win.getNormalBounds(), maximizada: win.isMaximized() }));
}
