import { afterNextRender } from "@angular/core";
import { Component } from "@angular/core";
import { computed } from "@angular/core";
import { ElementRef } from "@angular/core";
import { inject } from "@angular/core";
import { Injector } from "@angular/core";
import { resource } from "@angular/core";
import { signal } from "@angular/core";
import { viewChild } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { RouterLink } from "@angular/router";
import { combineLatest } from "rxjs";
import { map } from "rxjs";
import type { Observable } from "rxjs";
import { CAMPOS } from "../informe-rendimentos-irpf/campo";
import type { CampoDoInforme } from "../informe-rendimentos-irpf/campo";
import { nonUndefined } from "../util/non-undefined";
import { AcervoDaPrevisao } from "./acervo-da-previsao";
import type { SomasDoAno } from "./acervo-da-previsao";
import { Conta } from "./conta";
import type { Papel } from "./entrada";
import { Matriz } from "./matriz";
import { somaEscolhida } from "./matriz";
import type { AnoDaMatriz } from "./matriz";
import type { Escolhas } from "./matriz";
import { PapeisEscolhidos } from "./papeis-escolhidos";
import { Treinador } from "./treinador";
import type { EventoDoTreino } from "./treinador";
import type { Exemplo } from "./treino";

// os campos de todos os leiautes do informe: o campo que não aparece nos exemplos fica sem fórmula
const TODOS_OS_CAMPOS = Object.keys(CAMPOS) as CampoDoInforme[];

/** O resultado da previsão: aprende com os anos em Exemplo e mostra cada campo do informe em cada ano. */
@Component({
  imports: [Conta, Matriz, RouterLink],
  selector: "app-resultado-da-previsao",
  template: `
    <header>
      <h1>Previsão do informe de rendimentos</h1>
      <a routerLink="/informe">Voltar à escolha dos anos</a>
    </header>
    @if (anos(); as anos) {
      @if (aprendizados.value(); as aprendizados) {
        <app-matriz-previsao [anos]="anos" [aprendizados]="aprendizados" [pagamentos]="pagamentosPorTipo.value()"
          [(escolhas)]="escolhas" [aberto]="aberto()" (abre)="abre($event)"/>
      }
      @if (conta(); as conta) {
        <app-conta-do-campo [campo]="conta.campo" [soma]="conta.soma" [anos]="anos"
          [descricoes]="descricoes.value()" [pagamentos]="pagamentos.value()"/>
      }
    }
  `,
  styles: [`
    :host {
      display: grid;
      // uma rolagem só, para a matriz e a conta: a coluna cresce até a largura mínima das tabelas
      grid-template-columns: minmax(min-content, 1fr);
      align-content: start;
      container-type: inline-size;
      box-sizing: border-box;
      height: 100%;
      overflow: auto;
      padding: 32px;
      background: var(--color-bg);
      color: var(--color-text);
    }

    header {
      position: sticky;
      left: 0;
      width: 100cqw;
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
  private readonly treinador = inject(Treinador);
  private readonly injector = inject(Injector);
  private readonly papeis = inject(PapeisEscolhidos).papeis;
  protected readonly anos = signal<readonly AnoDaMatriz[] | undefined>(undefined);
  private readonly exemplos = computed(() =>
    this.anos()?.flatMap(ano => ano.papel === "exemplo" ? [ano.somas] : []));
  protected readonly aprendizados = rxResource({
    params: () => this.exemplos(),
    stream: ({ params: exemplos }) => this.aprende(exemplos),
  });
  protected readonly descricoes = resource({
    loader: () => this.acervo.descricoes(),
    defaultValue: new Map<string, string>(),
  });
  protected readonly pagamentosPorTipo = resource({
    loader: () => this.acervo.pagamentosPorTipo(),
    defaultValue: new Map<number, ReadonlyMap<string, number>>(),
  });
  protected readonly pagamentos = resource({
    loader: () => this.acervo.pagamentos(),
    defaultValue: [],
  });
  protected readonly escolhas = signal<Escolhas>(new Map());
  protected readonly aberto = signal<CampoDoInforme | undefined>(undefined);
  protected readonly conta = computed(() => {
    const campo = this.aberto();
    if (campo === undefined) return undefined;
    const evento = this.aprendizados.value()?.get(campo);
    if (evento?.tipo !== "aprendido") return undefined;
    return { campo, soma: somaEscolhida(campo, evento.somas, this.escolhas()) };
  });
  private readonly contaNaTela = viewChild(Conta, { read: ElementRef<HTMLElement> });

  constructor() {
    void this.carrega();
  }

  protected abre(campo: CampoDoInforme): void {
    this.aberto.set(campo);
    // a conta do primeiro campo clicado só existe depois do desenho da tela
    afterNextRender(() => {
      this.contaNaTela()?.nativeElement.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, { injector: this.injector });
  }

  private async carrega(): Promise<void> {
    const papeis = [...this.papeis()];
    const somas = new Map((await this.acervo.somas(papeis.flatMap(([ano, papel]) => papel === "ignorado" ? [] : [ano])))
      .map(s => [s.ano, s]));
    this.anos.set(papeis.map(([ano, papel]) => anoDaMatriz(ano, papel, somas.get(ano))));
  }

  /** O último evento do treino de cada campo. A cada evento novo, emite o mapa inteiro outra vez. */
  private aprende(exemplos: readonly Exemplo[]): Observable<ReadonlyMap<CampoDoInforme, EventoDoTreino>> {
    return combineLatest(TODOS_OS_CAMPOS.map(campo => this.treinador.treina(exemplos, campo).pipe(
      map(evento => [campo, evento] as const),
    ))).pipe(map(pares => new Map(pares)));
  }
}

function anoDaMatriz(ano: number, papel: Papel, somas: SomasDoAno | undefined): AnoDaMatriz {
  if (papel === "ignorado") return { ano, papel };
  return { ano, papel, somas: nonUndefined(somas, `Sem as somas do ano ${ano}`) };
}
