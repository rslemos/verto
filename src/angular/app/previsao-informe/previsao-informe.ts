import { Component } from "@angular/core";
import { inject } from "@angular/core";
import { signal } from "@angular/core";
import { AcervoDaPrevisao } from "./acervo-da-previsao";
import type { AnoDoAcervo } from "./acervo-da-previsao";
import type { CampoDoInforme } from "../informe-rendimentos-irpf/campo";
import type { Summation } from "../subset-sum/summation";
import type { SomasDoAno } from "./acervo-da-previsao";
import { Entrada } from "./entrada";
import { papelInicial } from "./entrada";
import type { Papel } from "./entrada";
import { Matriz } from "./matriz";
import { paresNeutros } from "./neutros";
import type { GrupoNeutro } from "./neutros";
import type { AnoDaMatriz } from "./matriz";
import { treina } from "./treino";
import type { Exemplo } from "./treino";

/** O resultado do aprendizado: os anos como a matriz os mostra, a soma aprendida de cada campo e os grupos neutros. */
interface Resultado {
  readonly anos: readonly AnoDaMatriz[];
  readonly somas: ReadonlyMap<CampoDoInforme, Summation<string> | undefined>;
  readonly neutros: readonly GrupoNeutro[];
}

/** O caso de uso da previsão do informe de rendimentos: a entrada e, depois do aprendizado, a matriz. */
@Component({
  imports: [Entrada, Matriz],
  selector: "app-previsao-informe",
  template: `
    @if (resultado(); as resultado) {
      <div class="resultado">
        <header>
          <h1>Previsão do informe de rendimentos</h1>
          <button type="button" class="voltar" (click)="volta()">Voltar à escolha dos anos</button>
        </header>
        <app-matriz-previsao [anos]="resultado.anos" [somas]="resultado.somas" [neutros]="resultado.neutros"/>
      </div>
    } @else if (anos(); as anos) {
      <app-entrada-previsao [anos]="anos" [(papeis)]="papeis" (aprende)="aprende()"/>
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
export class PrevisaoInforme {
  private readonly acervo = inject(AcervoDaPrevisao);
  protected readonly anos = signal<readonly AnoDoAcervo[] | undefined>(undefined);
  protected readonly papeis = signal<ReadonlyMap<number, Papel>>(new Map());
  /** A matriz, depois do aprendizado; antes dele, a entrada. */
  protected readonly resultado = signal<Resultado | undefined>(undefined);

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
    const papel = (ano: number): Papel => papeis.get(ano) ?? "ignorado";
    const todos = (this.anos() ?? []).map(a => a.ano);
    const somas = new Map((await this.acervo.somas(todos.filter(ano => papel(ano) !== "ignorado"))).map(s => [s.ano, s]));
    const anos = todos.map(ano => anoDaMatriz(ano, papel(ano), somas.get(ano)));
    const exemplos = anos.flatMap(ano => ano.papel === "exemplo" ? [exemplo(ano.somas)] : []);
    const verbasDos = (qual: Papel) => anos.flatMap(ano => ano.papel !== "ignorado" && ano.papel === qual ? [ano.somas.verbas] : []);
    const neutros = paresNeutros(verbasDos("exemplo"), verbasDos("previsao"));
    // a matriz mostra a primeira soma de cada campo
    const somasAprendidas = new Map([...treina(exemplos)].map(([campo, somas]) => [campo, somas[0]]));
    this.resultado.set({ anos, somas: somasAprendidas, neutros });
  }

  /** De volta à entrada, com os papéis escolhidos. */
  protected volta(): void {
    this.resultado.set(undefined);
  }
}

function anoDaMatriz(ano: number, papel: Papel, somas: SomasDoAno | undefined): AnoDaMatriz {
  if (papel === "ignorado") return { ano, papel };
  if (somas === undefined) throw new Error(`Sem as somas do ano ${ano}`);
  return { ano, papel, somas };
}

function exemplo({ ano, verbas, campos }: SomasDoAno): Exemplo {
  // a entrada não deixa o ano sem informe ser exemplo
  if (campos === undefined) throw new Error(`O ano ${ano} é exemplo sem informe`);
  return { verbas, campos };
}
