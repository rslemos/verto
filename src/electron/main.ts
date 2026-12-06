import { BrowserWindow } from "electron";
import { app } from "electron";
import { dialog } from "electron";
import { existsSync } from "node:fs";
import * as path from "node:path";
import { connectPostgres } from "./postgres";
import { registerIpcHandlers } from "./ipc";

// Sem padrão de propósito: abrir na produção tem que ser uma escolha explícita, nunca um esquecimento.
const database = process.env["VERTO_DB"];
if (!database) {
  dialog.showErrorBox("verto", "Nenhum banco escolhido: defina VERTO_DB com o nome do banco (ou use npm run prd).");
  process.exit(1);
}

const postgres = connectPostgres({
  host: process.env["PGHOST"] ?? "/var/run/postgresql",
  database,
});

app.whenReady().then(() => {
  registerIpcHandlers(postgres);

  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
    },
  });

  win.webContents.on("console-message", ({ level, message, lineNumber, sourceId }) => {
    console.log(`[renderer:${level}] ${message} (${sourceId}:${lineNumber})`);
  });

  const owner = win.webContents.id;
  win.webContents.on("did-start-navigation", ({ isMainFrame, isSameDocument }) => {
    if (isMainFrame && !isSameDocument) postgres.releaseOwner(owner);
  });
  win.webContents.on("render-process-gone", () => postgres.releaseOwner(owner));
  win.on("closed", () => postgres.releaseOwner(owner));

  // Direto para Downloads, sem diálogo; nunca por cima de um arquivo existente (o original costuma estar lá).
  win.webContents.session.on("will-download", (_event, item) => {
    const { name, ext } = path.parse(item.getFilename());
    const pasta = app.getPath("downloads");
    let destino = path.join(pasta, item.getFilename());
    for (let n = 1; existsSync(destino); n++) destino = path.join(pasta, `${name} (${n})${ext}`);
    item.setSavePath(destino);
  });

  win.loadURL("http://localhost:4200");
});
