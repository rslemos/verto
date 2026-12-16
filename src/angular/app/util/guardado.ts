import { effect } from "@angular/core";
import { signal } from "@angular/core";
import type { WritableSignal } from "@angular/core";

/**
 * Um texto que o navegador guarda entre uma execução do app e outra: nasce com o último valor e grava cada mudança.
 * Uso: num campo de componente, ou de objeto criado num campo dele, onde o effect tem contexto de injeção.
 * Por que localStorage? É do próprio navegador, sem banco. Ele pertence à origem da página: quando o app trocar
 * file:// por app://, o que estava guardado some uma vez.
 */
export function guardado(chave: string): WritableSignal<string> {
  const valor = signal(localStorage.getItem(chave) ?? "");
  effect(() => localStorage.setItem(chave, valor()));
  return valor;
}
