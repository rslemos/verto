import { Component } from "@angular/core";
import { inject } from "@angular/core";
import { resource } from "@angular/core";
import { signal } from "@angular/core";
import { Router } from "@angular/router";
import { AcervoDaPrevisao } from "./acervo-da-previsao";
import type { AnoDoAcervo } from "./acervo-da-previsao";
import { Entrada } from "./entrada";
import { papelInicial } from "./entrada";
import { PapeisEscolhidos } from "./papeis-escolhidos";

/** O caso de uso da previsão do informe de rendimentos: começa pela entrada, que leva à matriz. */
@Component({
  imports: [Entrada],
  selector: "app-previsao-informe",
  template: `
    @if (anos(); as anos) {
      <app-entrada-previsao [anos]="anos" [pagamentos]="pagamentos.value()" [lancamentos]="lancamentos.value()"
        [(papeis)]="papeis" (aprende)="aprende()"/>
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
  private readonly router = inject(Router);
  protected readonly anos = signal<readonly AnoDoAcervo[] | undefined>(undefined);
  protected readonly pagamentos = resource({
    loader: () => this.acervo.pagamentosPorTipo(),
    defaultValue: new Map<number, ReadonlyMap<string, number>>(),
  });
  protected readonly lancamentos = resource({
    loader: () => this.acervo.lancamentosPorRubrica(),
    defaultValue: new Map<number, ReadonlyMap<string, number>>(),
  });
  protected readonly papeis = inject(PapeisEscolhidos).papeis;

  constructor() {
    void this.carrega();
  }

  private async carrega(): Promise<void> {
    const anos = await this.acervo.anos();
    this.papeis.update(escolhidos => new Map(anos.map(ano => [ano.ano, escolhidos.get(ano.ano) ?? papelInicial(ano)])));
    this.anos.set(anos);
  }

  protected async aprende(): Promise<void> {
    await this.router.navigateByUrl("/informe/matriz");
  }
}
