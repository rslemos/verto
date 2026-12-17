import { Component } from "@angular/core";
import { inject } from "@angular/core";
import { RouterOutlet } from "@angular/router";
import { BANCO } from "./banco/banco";
import { PRODUCAO } from "./banco/banco";

@Component({
  imports: [RouterOutlet],
  selector: "app-root",
  host: { "[class.fora-da-producao]": "foraDaProducao" },
  template: `
    @if (foraDaProducao) {
      <div class="faixa"><span>{{ banco }}</span></div>
    }
    <main><router-outlet/></main>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      height: 100%;
      box-sizing: border-box;
    }

    :host(.fora-da-producao) {
      border: 2px solid var(--color-banco);
    }

    .faixa {
      flex: none;
      display: flex;
      justify-content: center;
      padding: 2px;
      background: repeating-linear-gradient(-45deg, var(--color-banco) 0 10px, var(--color-banco-claro) 10px 20px);
    }

    .faixa span {
      padding: 0 8px;
      border-radius: 4px;
      background: var(--color-banco);
      color: white;
      font: var(--mat-sys-label-medium);
    }

    // As telas se posicionam com position: fixed. O contain faz do main o bloco de referência delas:
    // assim a faixa e a borda nunca cobrem a tela, nem o véu.
    main {
      flex: 1;
      min-height: 0;
      position: relative;
      contain: layout;
    }
  `,
})
export class App {
  protected readonly banco = inject(BANCO);
  protected readonly foraDaProducao = this.banco !== PRODUCAO;
}
