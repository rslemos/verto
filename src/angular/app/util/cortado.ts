import { DestroyRef } from "@angular/core";
import { Directive } from "@angular/core";
import { ElementRef } from "@angular/core";
import { inject } from "@angular/core";
import { signal } from "@angular/core";

/**
 * Se o conteúdo do elemento passa da altura dele, como signal, atualizado a cada mudança de tamanho.
 * Uso: <div appCortado #medida="cortado">, lido no template como medida.cortado().
 * Por que diretiva? O mesmo motivo da Largura: o ResizeObserver fica num lugar só, com a vida do elemento.
 */
@Directive({ selector: "[appCortado]", exportAs: "cortado" })
export class Cortado {
  private readonly atual = signal(false);
  readonly cortado = this.atual.asReadonly();

  constructor() {
    const elemento = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const observador = new ResizeObserver(() => this.atual.set(elemento.scrollHeight > elemento.clientHeight));
    observador.observe(elemento);
    inject(DestroyRef).onDestroy(() => observador.disconnect());
  }
}
