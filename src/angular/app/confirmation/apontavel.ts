import { afterRenderEffect } from "@angular/core";
import { computed } from "@angular/core";
import { Directive } from "@angular/core";
import { ElementRef } from "@angular/core";
import { inject } from "@angular/core";
import { input } from "@angular/core";
import { model } from "@angular/core";

/** Um campo do formulário ligado à sua região no PDF: o mouse num aponta o outro, e o apontado vem à vista. */
@Directive({
  selector: "[appApontavel]",
  host: {
    "[class.apontada]": "apontada_()",
    "(mouseenter)": "apontada.set(appApontavel())",
    "(mouseleave)": "apontada.set(undefined)",
  },
})
export class Apontavel<K> {
  readonly appApontavel = input.required<K>();
  readonly apontada = model<K | undefined>(undefined);
  protected readonly apontada_ = computed(() => this.apontada() === this.appApontavel());

  constructor() {
    const elemento = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterRenderEffect(() => {
      if (this.apontada_()) elemento.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
  }
}
