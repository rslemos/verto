import { afterRenderEffect } from "@angular/core";
import { computed } from "@angular/core";
import { Directive } from "@angular/core";
import { ElementRef } from "@angular/core";
import { inject } from "@angular/core";
import { Injectable } from "@angular/core";
import { input } from "@angular/core";
import { signal } from "@angular/core";
import type { Texto } from "../pdf/pdf";

/** O trecho apontado num form de confirmação, pelo mouse no campo ou no PDF. O form o declara nos providers. */
@Injectable()
export class Apontamento {
  readonly texto = signal<Texto | undefined>(undefined);
}

/**
 * Um campo do form ligado à sua região no PDF: o mouse no campo aponta a região, e o campo apontado fica destacado
 * (classe apontado) e vem à vista. Uso: <td [appApontavel]="rubrica.proventos">.
 * Por que diretiva? Sem ela, cada campo repete os eventos do mouse e a comparação com o apontado.
 */
@Directive({
  selector: "[appApontavel]",
  host: {
    "[class.apontado]": "apontado()",
    "(mouseenter)": "apontamento.texto.set(appApontavel())",
    "(mouseleave)": "apontamento.texto.set(undefined)",
  },
})
export class Apontavel {
  /** `undefined` para o campo sem valor: ele não aponta nada. */
  readonly appApontavel = input.required<Texto | undefined>();
  protected readonly apontamento = inject(Apontamento);
  // sem o teste do undefined, com nada apontado, todos os campos sem valor ficariam destacados
  protected readonly apontado = computed(() => {
    const texto = this.appApontavel();
    return texto !== undefined && texto === this.apontamento.texto();
  });

  constructor() {
    const elemento = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    // apontado pelo PDF, o campo pode estar fora da parte visível do form
    afterRenderEffect(() => {
      if (this.apontado()) elemento.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
  }
}
