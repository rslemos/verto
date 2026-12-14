import { Directive } from "@angular/core";

/**
 * Tira a caixa do host: os filhos do host viram itens do grid da confirmação. Vale para o form montado dentro da
 * confirmação. Por que diretiva, e não CSS da confirmação? O CSS da confirmação não alcança o host de um form
 * projetado (encapsulamento de estilo do Angular), a não ser com ::ng-deep.
 */
@Directive({
  selector: "[appSemCaixa]",
  host: { "style": "display: contents" },
})
export class SemCaixa {}
