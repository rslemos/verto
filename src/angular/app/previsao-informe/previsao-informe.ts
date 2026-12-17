import { Component } from "@angular/core";

/** O caso de uso da previsão do informe de rendimentos. */
@Component({
  selector: "app-previsao-informe",
  template: `<h1>Previsão do informe de rendimentos</h1>`,
  styles: [`
    :host {
      display: block;
      height: 100%;
      overflow: auto;
      padding: 32px;
      background: var(--color-bg);
      color: var(--color-text);
    }

    h1 {
      margin: 0;
      font: var(--mat-sys-headline-small);
      font-weight: 700;
    }
  `],
})
export class PrevisaoInforme {}
