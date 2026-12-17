import { Component } from "@angular/core";
import { computed } from "@angular/core";
import { inject } from "@angular/core";
import { signal } from "@angular/core";
import { AcervoDaPredicao } from "./acervo-da-predicao";
import type { AnoDoAcervo } from "./acervo-da-predicao";
import { Entrada } from "./entrada";
import { papelInicial } from "./entrada";
import { Matriz } from "./matriz";
import type { AnoDaMatriz } from "./matriz";
import { prediz } from "./predicao";
import type { CampoPredito } from "./predicao";
import type { Papel } from "./predicao";

/** O caso de uso da predição do informe de rendimentos: a entrada e, depois do aprendizado, a matriz. */
@Component({
  imports: [Entrada, Matriz],
  selector: "app-predicao-informe",
  template: `
    @if (campos(); as campos) {
      <div class="resultado">
        <header>
          <h1>Predição do informe de rendimentos</h1>
          <button type="button" class="voltar" (click)="volta()">Voltar à escolha dos anos</button>
        </header>
        <app-matriz-predicao [anos]="anosDaMatriz()" [campos]="campos"/>
      </div>
    } @else if (anos(); as anos) {
      <app-entrada-predicao [anos]="anos" [(papeis)]="papeis" (aprende)="aprende()"/>
    }
  `,
  styles: [`
    :host {
      display: block;
      height: 100%;
      overflow: auto;
      background: var(--color-bg);
    }

    .resultado {
      padding: 32px;
      color: var(--color-text);
    }

    header {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      margin-bottom: 20px;
    }

    h1 {
      margin: 0;
      font: var(--mat-sys-headline-small);
      font-weight: 700;
    }

    .voltar {
      padding: 0;
      border: none;
      background: none;
      color: var(--mat-sys-primary);
      font: inherit;
      text-decoration: underline;
      cursor: pointer;
    }
  `],
})
export class PredicaoInforme {
  private readonly acervo = inject(AcervoDaPredicao);
  protected readonly anos = signal<readonly AnoDoAcervo[] | undefined>(undefined);
  protected readonly papeis = signal<ReadonlyMap<number, Papel>>(new Map());
  /** A matriz, depois do aprendizado; antes dele, a entrada. */
  protected readonly campos = signal<readonly CampoPredito[] | undefined>(undefined);
  protected readonly anosDaMatriz = computed<readonly AnoDaMatriz[]>(() => {
    const papeis = this.papeis();
    return (this.anos() ?? []).map(({ ano }) => ({ ano, papel: papeis.get(ano) ?? "ignorar" }));
  });

  constructor() {
    void this.carrega();
  }

  private async carrega(): Promise<void> {
    const anos = await this.acervo.anos();
    this.papeis.set(new Map(anos.map(ano => [ano.ano, papelInicial(ano)])));
    this.anos.set(anos);
  }

  protected async aprende(): Promise<void> {
    const papeis = this.papeis();
    const anos = (this.anos() ?? []).map(a => a.ano).filter(ano => (papeis.get(ano) ?? "ignorar") !== "ignorar");
    this.campos.set(prediz(await this.acervo.somas(anos), papeis));
  }

  /** De volta à entrada, com os papéis escolhidos. */
  protected volta(): void {
    this.campos.set(undefined);
  }
}
