import { Component } from "@angular/core";
import { computed } from "@angular/core";
import { inject } from "@angular/core";
import { signal } from "@angular/core";
import { RouterLink } from "@angular/router";
import { CAMPOS } from "../informe-rendimentos-irpf/campo";
import type { CampoDoInforme } from "../informe-rendimentos-irpf/campo";
import { nonUndefined } from "../util/non-undefined";
import { AcervoDaPrevisao } from "./acervo-da-previsao";
import type { SomasDoAno } from "./acervo-da-previsao";
import type { Papel } from "./entrada";
import { Matriz } from "./matriz";
import type { AnoDaMatriz } from "./matriz";
import { PapeisEscolhidos } from "./papeis-escolhidos";
import { treina } from "./treino";

// os campos de todos os leiautes do informe: o campo que não aparece nos exemplos fica sem fórmula
const TODOS_OS_CAMPOS = Object.keys(CAMPOS) as CampoDoInforme[];

/** O resultado da previsão: aprende com os anos em Exemplo e mostra cada campo do informe em cada ano. */
@Component({
  imports: [Matriz, RouterLink],
  selector: "app-resultado-da-previsao",
  template: `
    <header>
      <h1>Previsão do informe de rendimentos</h1>
      <a routerLink="/informe">Voltar à escolha dos anos</a>
    </header>
    @if (anos(); as anos) {
      <app-matriz-previsao [anos]="anos" [aprendizados]="aprendizados()"/>
    }
  `,
  styles: [`
    :host {
      display: block;
      box-sizing: border-box;
      height: 100%;
      overflow: auto;
      padding: 32px;
      background: var(--color-bg);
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

    a {
      color: var(--mat-sys-primary);
    }
  `],
})
export class ResultadoDaPrevisao {
  private readonly acervo = inject(AcervoDaPrevisao);
  private readonly papeis = inject(PapeisEscolhidos).papeis;
  protected readonly anos = signal<readonly AnoDaMatriz[] | undefined>(undefined);
  private readonly exemplos = computed(() =>
    this.anos()?.flatMap(ano => ano.papel === "exemplo" ? [ano.somas] : []));
  protected readonly aprendizados = computed(() =>
    new Map(TODOS_OS_CAMPOS.map(campo => [campo, treina(this.exemplos() ?? [], campo)])));

  constructor() {
    void this.carrega();
  }

  private async carrega(): Promise<void> {
    const papeis = [...this.papeis()];
    const somas = new Map((await this.acervo.somas(papeis.flatMap(([ano, papel]) => papel === "ignorado" ? [] : [ano])))
      .map(s => [s.ano, s]));
    this.anos.set(papeis.map(([ano, papel]) => anoDaMatriz(ano, papel, somas.get(ano))));
  }
}

function anoDaMatriz(ano: number, papel: Papel, somas: SomasDoAno | undefined): AnoDaMatriz {
  if (papel === "ignorado") return { ano, papel };
  return { ano, papel, somas: nonUndefined(somas, `Sem as somas do ano ${ano}`) };
}
