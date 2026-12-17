import { ipcMain } from "electron";
import { IpcMainInvokeEvent } from "electron";
import { ElectronApi } from "./api";
import type { Postgres } from "./postgres";


type IpcHandler<T> = T extends (...args: infer A) => Promise<infer R> | infer R
  ? (event: IpcMainInvokeEvent, ...args: A) => Promise<R> | R
  : never;

// Só os métodos atravessam o IPC; os valores (o banco) o preload já entrega prontos.
type IpcHandlers<T> = {
  [K in keyof T as T[K] extends (...args: never[]) => unknown ? K : never]: IpcHandler<T[K]>;
};

export function registerIpcHandlers(postgres: Postgres): void {
  const handlers: IpcHandlers<ElectronApi> = {
    "db:query": (event, sql, params, tx) => postgres.query(event.sender.id, sql, params, tx),
    "db:begin": (event) => postgres.begin(event.sender.id),
    "db:end": (event, tx, action) => postgres.end(event.sender.id, tx, action),
  };

  Object.entries(handlers).forEach(([channel, handler]) => ipcMain.handle(channel, handler))
}
