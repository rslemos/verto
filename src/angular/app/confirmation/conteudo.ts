import { Component } from "@angular/core";

/**
 * O conteúdo de um form na confirmação, com rolagem própria: o PDF ao lado não rola junto. Todo form põe o que
 * mostra aqui dentro.
 */
@Component({
  selector: "app-conteudo",
  template: `<ng-content/>`,
  styles: [`
    :host {
      flex: 1;
      min-width: 0;
      min-height: 0;
      display: flex;
      flex-direction: column;
      padding: 20px;
      overflow: auto;
    }
  `],
})
export class Conteudo {}
