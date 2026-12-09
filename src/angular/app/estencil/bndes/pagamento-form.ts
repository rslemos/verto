import { JsonPipe } from "@angular/common";
import { Component } from "@angular/core";
import { input } from "@angular/core";
import type { DadosExtraidosPagamentoBndes } from "./pagamento";

@Component({
  selector: "app-estencil-pagamento-bndes-form",
  imports: [JsonPipe],
  template: `<pre>{{ extraido() | json }}</pre>`,
  styles: [`
    pre {
      margin: 0;
      font-size: 12px;
    }
  `],
})
export class EstencilPagamentoBndesForm {
  readonly extraido = input.required<DadosExtraidosPagamentoBndes>();
}
