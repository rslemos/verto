import { DestroyRef } from "@angular/core";
import { Directive } from "@angular/core";
import { ElementRef } from "@angular/core";
import { inject } from "@angular/core";
import { signal } from "@angular/core";

/**
 * A largura do elemento como signal, atualizada a cada mudança de tamanho. Uso: <div appLargura>, lida pelo
 * componente com viewChild(Largura).
 * Por que diretiva? O ResizeObserver é API do navegador. A diretiva o deixa num lugar só, com a vida do elemento.
 */
@Directive({ selector: "[appLargura]" })
export class Largura {
  private readonly atual = signal<number | undefined>(undefined);
  /** `undefined` até a primeira medida. */
  readonly largura = this.atual.asReadonly();

  constructor() {
    const elemento = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const observador = new ResizeObserver(() => this.atual.set(elemento.clientWidth));
    observador.observe(elemento);
    inject(DestroyRef).onDestroy(() => observador.disconnect());
  }
}
