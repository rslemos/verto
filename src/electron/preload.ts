import { contextBridge } from "electron";
import { ipcRenderer } from "electron";
import type { ElectronApi } from "./api";

// O main passa o banco na linha de comando do renderer (additionalArguments).
const prefixo = "--verto-banco=";
const banco = process.argv.find((arg) => arg.startsWith(prefixo))?.slice(prefixo.length);
if (banco === undefined) throw new Error("O main não disse o banco do renderer.");

const api: ElectronApi = {
  banco,
  "db:query": (sql, params, tx) => ipcRenderer.invoke("db:query", sql, params, tx),
  "db:begin": () => ipcRenderer.invoke("db:begin"),
  "db:end": (tx, action) => ipcRenderer.invoke("db:end", tx, action),
};

contextBridge.exposeInMainWorld("api", api);
