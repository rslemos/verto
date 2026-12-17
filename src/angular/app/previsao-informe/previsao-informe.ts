import { Component } from "@angular/core";
import { inject } from "@angular/core";
import { signal } from "@angular/core";
import { AcervoDaPrevisao } from "./acervo-da-previsao";
import type { AnoDoAcervo } from "./acervo-da-previsao";
import { Entrada } from "./entrada";
import { papelInicial } from "./entrada";
import type { Papel } from "./entrada";

/** O caso de uso da previsão do informe de rendimentos: a entrada, com os anos do acervo. */
@Component({
  imports: [Entrada],
  selector: "app-previsao-informe",
  template: `
    @if (anos(); as anos) {
      <app-entrada-previsao [anos]="anos" [(papeis)]="papeis"/>
    }
  `,
  styles: [`
    :host {
      display: block;
      height: 100%;
      overflow: auto;
      background: var(--color-bg);
    }
  `],
})
export class PrevisaoInforme {
  private readonly acervo = inject(AcervoDaPrevisao);
  protected readonly anos = signal<readonly AnoDoAcervo[] | undefined>(undefined);
  protected readonly papeis = signal<ReadonlyMap<number, Papel>>(new Map());

  constructor() {
    void this.carrega();
  }

  private async carrega(): Promise<void> {
    const anos = await this.acervo.anos();
    this.papeis.set(new Map(anos.map(ano => [ano.ano, papelInicial(ano)])));
    this.anos.set(anos);
  }
}
