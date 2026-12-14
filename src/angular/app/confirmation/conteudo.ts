import { Component } from "@angular/core";

/**
 * O conteúdo de um form na confirmação. Ocupa a área "conteudo" do grid da confirmação: entre o cabeçalho e o
 * rodapé, com rolagem própria. Todo form põe o que mostra aqui dentro.
 */
@Component({
  selector: "app-conteudo",
  template: `<ng-content/>`,
  styles: [`
    :host {
      grid-area: conteudo;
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
