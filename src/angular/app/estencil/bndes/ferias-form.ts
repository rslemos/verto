import { JsonPipe } from "@angular/common";
import { Component } from "@angular/core";
import { input } from "@angular/core";
import type { DadosExtraidosFeriasBndes } from "./ferias";

@Component({
  selector: "app-estencil-ferias-bndes-form",
  imports: [JsonPipe],
  template: `<pre>{{ extraido() | json }}</pre>`,
  styles: [`
    pre {
      margin: 0;
      font-size: 12px;
    }
  `],
})
export class EstencilFeriasBndesForm {
  readonly extraido = input.required<DadosExtraidosFeriasBndes>();
}
