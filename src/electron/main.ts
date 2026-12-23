import { BrowserWindow } from "electron";
import type { BrowserWindowConstructorOptions } from "electron";
import { app } from "electron";
import { dialog } from "electron";
import { session } from "electron";
import { existsSync } from "node:fs";
import * as path from "node:path";
import { abrePglite } from "./pglite";
import { connectPostgres } from "./postgres";
import type { Postgres } from "./postgres";
import { registerIpcHandlers } from "./ipc";
import { posiciona } from "./posicoes";

// Sem padrão de propósito: abrir na produção tem que ser uma escolha explícita, nunca um esquecimento.
const database = process.env["VERTO_DB"];
if (!database) {
  dialog.showErrorBox("verto", "Nenhum banco escolhido: defina VERTO_DB com o nome do banco (ou use npm run prd).");
  process.exit(1);
}

// Cada banco tem o seu diretório de dados: dev e prd abrem juntos sem disputar o mesmo
// localStorage, e o banco de uma janela nunca se confunde com o da outra.
app.setPath("userData", path.join(app.getPath("appData"), "verto", database));

// A trava mora no diretório de dados: uma instância por banco.
if (!app.requestSingleInstanceLock()) {
  app.quit();
  process.exit(0);
}

// Com VERTO_MOTOR=pglite, o banco é um Postgres embutido, guardado inteiro num diretório dentro do de dados.
// Sem servidor nenhum para instalar: é o caminho no Windows.
async function abreBanco(nome: string): Promise<Postgres> {
  if (process.env["VERTO_MOTOR"] === "pglite") {
    const pglite = await abrePglite({
      dataDir: path.join(app.getPath("userData"), "pglite"),
      diretorioSql: path.join(app.getAppPath(), "db"),
    });
    // O Electron não espera promessa no quit: segura a saída até o banco fechar.
    let fechado = false;
    app.on("will-quit", (event) => {
      if (fechado) return;
      event.preventDefault();
      void pglite.fecha().finally(() => {
        fechado = true;
        app.quit();
      });
    });
    return pglite;
  }
  return connectPostgres({ host: process.env["PGHOST"] ?? "/var/run/postgresql", database: nome });
}

function opcoes(): BrowserWindowConstructorOptions {
  return {
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      additionalArguments: [`--verto-banco=${database}`],
    },
  };
}

// Cada caso de uso abre na sua janela; cada janela tem as suas transações no banco.
function acompanhaJanelas(postgres: Postgres): void {
  app.on("browser-window-created", (_event, win) => {
    win.webContents.on("console-message", ({ level, message, lineNumber, sourceId }) => {
      console.log(`[renderer ${win.id}:${level}] ${message} (${sourceId}:${lineNumber})`);
    });

    const owner = win.webContents.id;
    win.webContents.on("did-start-navigation", ({ isMainFrame, isSameDocument }) => {
      if (isMainFrame && !isSameDocument) postgres.releaseOwner(owner);
    });
    win.webContents.on("render-process-gone", () => postgres.releaseOwner(owner));
    win.on("closed", () => postgres.releaseOwner(owner));

    // A janela aberta pelo window.open tem o preload, para chegar ao banco, e não fecha quando a de origem fecha.
    win.webContents.setWindowOpenHandler(() => ({
      action: "allow",
      outlivesOpener: true,
      overrideBrowserWindowOptions: opcoes(),
    }));
    // Os casos de uso abrem maximizados: o usuário trabalha neles com a tela toda.
    win.webContents.on("did-create-window", (filha, { url }) =>
      posiciona(filha, new URL(url).pathname, () => filha.maximize()));
  });
}

let inicial: BrowserWindow | undefined;

function abreInicial(): void {
  if (inicial) {
    if (inicial.isMinimized()) inicial.restore();
    inicial.focus();
    return;
  }
  // A inicial só tem os botões dos casos de uso: pequena, no meio da tela.
  const win = new BrowserWindow({ ...opcoes(), width: 800, height: 560, center: true });
  posiciona(win, "/", () => undefined);
  win.on("closed", () => (inicial = undefined));
  win.loadURL("http://localhost:4200");
  inicial = win;
}

// Abrir o Verto de novo no mesmo banco traz de volta a janela inicial, mesmo se ela foi fechada.
app.on("second-instance", () => abreInicial());

app.whenReady().then(async () => {
  const postgres = await abreBanco(database);
  acompanhaJanelas(postgres);
  registerIpcHandlers(postgres);

  // Direto para Downloads, sem diálogo; nunca por cima de um arquivo existente (o original costuma estar lá).
  session.defaultSession.on("will-download", (_event, item) => {
    const { name, ext } = path.parse(item.getFilename());
    const pasta = app.getPath("downloads");
    let destino = path.join(pasta, item.getFilename());
    for (let n = 1; existsSync(destino); n++) destino = path.join(pasta, `${name} (${n})${ext}`);
    item.setSavePath(destino);
  });

  abreInicial();
});
