import { Component } from "@angular/core";
import { computed } from "@angular/core";
import { input } from "@angular/core";
import { signal } from "@angular/core";
import { MatButtonToggle } from "@angular/material/button-toggle";
import { MatButtonToggleGroup } from "@angular/material/button-toggle";
import { MatFormField } from "@angular/material/form-field";
import { MatProgressBar } from "@angular/material/progress-bar";
import { MatOption } from "@angular/material/select";
import { MatSelect } from "@angular/material/select";
import { MatSelectTrigger } from "@angular/material/select";
import { MatTooltip } from "@angular/material/tooltip";
import { CAMPOS } from "../informe-rendimentos-irpf/campo";
import type { CampoDoInforme } from "../informe-rendimentos-irpf/campo";
import { evaluate } from "../subset-sum/summation";
import type { Summation } from "../subset-sum/summation";
import type { SomasDoAno } from "./acervo-da-previsao";
import type { GrupoNeutro } from "./neutros";
import type { EventoDoTreino } from "./treinador";
import type { Andamento } from "./treino";
import { nonUndefined } from "../util/non-undefined";
import { Reais } from "../util/reais";

type Situacao = "bate" | "nao-bate" | "previsto" | "sem-formula" | "aprendendo" | "ignorado";

const SITUACOES: { readonly [S in Situacao]: string } = {
  "bate": "bate",
  "nao-bate": "não bate",
  "previsto": "previsto",
  "sem-formula": "sem fórmula",
  "aprendendo": "aprendendo",
  "ignorado": "ignorado",
};

/** Um ano do acervo na matriz: o papel escolhido pelo usuário e, se o ano não é ignorado, as somas do ano. */
export type AnoDaMatriz =
  | { readonly ano: number; readonly papel: "ignorado" }
  | { readonly ano: number; readonly papel: "exemplo" | "previsao"; readonly somas: SomasDoAno };

/** Uma célula da matriz: o valor calculado pela soma, a situação e o valor do informe, se o ano tem informe. */
interface Celula {
  readonly valor: bigint | undefined;
  readonly situacao: Situacao;
  readonly informe: bigint | undefined;
}

function celula(ano: AnoDaMatriz, campo: CampoDoInforme, soma: Summation<string>): Celula {
  if (ano.papel === "ignorado") return { valor: undefined, situacao: "ignorado", informe: undefined };
  const { verbas, campos } = ano.somas;
  const informe = campos.get(campo);
  const valor = evaluate(soma, codigo => verbas.get(codigo) ?? 0n);
  if (ano.papel === "previsao") return { valor, situacao: "previsto", informe };
  return { valor, situacao: valor === informe ? "bate" : "nao-bate", informe };
}

function celulaSemSoma(ano: AnoDaMatriz, campo: CampoDoInforme, situacao: "sem-formula" | "aprendendo"): Celula {
  if (ano.papel === "ignorado") return { valor: undefined, situacao: "ignorado", informe: undefined };
  return { valor: undefined, situacao, informe: ano.somas.campos.get(campo) };
}

/** Uma linha da matriz: o campo do informe, o estado do aprendizado dele e uma célula por ano. */
type Linha = { readonly campo: CampoDoInforme; readonly nome: string; readonly celulas: readonly Celula[] } & (
  | { readonly tipo: "aprendido"; readonly formulas: readonly string[]; readonly escolhida: number }
  | ({ readonly tipo: "aprendendo" } & Andamento)
  | { readonly tipo: "sem-formula" }
);

/** Uma célula de grupo neutro: zero, a soma que não zerou, ou ausente, quando o ano não tem nenhuma verba do grupo. */
type CelulaNeutra =
  | { readonly situacao: "zero" | "ausente" | "ignorado" }
  | { readonly situacao: "soma"; readonly valor: bigint };

function celulaNeutra(ano: AnoDaMatriz, grupo: GrupoNeutro): CelulaNeutra {
  if (ano.papel === "ignorado") return { situacao: "ignorado" };
  const { verbas } = ano.somas;
  if (grupo.every(codigo => !verbas.has(codigo))) return { situacao: "ausente" };
  const valor = grupo.reduce((total, codigo) => total + (verbas.get(codigo) ?? 0n), 0n);
  return valor === 0n ? { situacao: "zero" } : { situacao: "soma", valor };
}

/**
 * Um grupo neutro é global quando zera em algum exemplo e não deixa diferença em nenhum. O ano em Previsão não conta:
 * só os exemplos restringem o treino.
 */
function ehGlobal(anos: readonly AnoDaMatriz[], grupo: GrupoNeutro): boolean {
  const situacoes = anos.filter(ano => ano.papel === "exemplo").map(ano => celulaNeutra(ano, grupo).situacao);
  return situacoes.includes("zero") && !situacoes.includes("soma");
}

const O_QUE_E_GRUPO_NEUTRO = "Grupo neutro: duas verbas que somam zero no ano, como um provento e o seu estorno. "
  + "Não é campo do informe.";

// a soma negativa sai sem o sinal: o campo do informe é positivo, e o sinal confunde mais do que ajuda
function escreve({ terms }: Summation<string>): string {
  return terms.length === 0 ? "nenhuma verba" : terms.join(" + ");
}

/** A matriz campo × ano: a soma aprendida de cada campo e o valor de cada campo em cada ano. */
@Component({
  imports: [MatButtonToggle, MatButtonToggleGroup, MatFormField, MatOption, MatProgressBar, MatSelect, MatSelectTrigger, MatTooltip, Reais],
  selector: "app-matriz-previsao",
  template: `
    <table>
      <thead>
        <tr>
          <td class="margem"></td>
          <th scope="col">Campo do informe</th>
          <th scope="col">Fórmula aprendida</th>
          @for (ano of anos(); track ano.ano) {
            <th scope="col" class="ano" [class]="ano.papel">{{ ano.ano }}</th>
          }
          <td class="margem"></td>
        </tr>
      </thead>
      <tbody>
        @for (linha of linhas(); track linha.campo) {
          <tr>
            <td class="margem"></td>
            <th scope="row" class="nome">{{ linha.nome }}</th>
            <td class="formula" [class.ausente]="linha.tipo === 'sem-formula'">
              @switch (linha.tipo) {
                @case ("aprendido") {
                  @if (linha.formulas.length > 1) {
                    <mat-form-field appearance="outline" subscriptSizing="dynamic">
                      <mat-select [value]="linha.escolhida" (valueChange)="escolhe(linha.campo, $event)"
                        [aria-label]="'Soma de ' + linha.nome" panelWidth="640px">
                        <mat-select-trigger>{{ linha.escolhida + 1 }} de {{ linha.formulas.length }}</mat-select-trigger>
                        @for (formula of linha.formulas; track $index) {
                          <mat-option [value]="$index">{{ $index + 1 }}: {{ formula }}</mat-option>
                        }
                      </mat-select>
                    </mat-form-field>
                  } @else {
                    {{ linha.formulas[0] }}
                  }
                }
                @case ("aprendendo") {
                  <!-- uma barra para cada sinal: a segunda nasce vazia, sem a animação de voltar do fim ao começo -->
                  @if (linha.sinal === "positivo") {
                    <mat-progress-bar [value]="linha.progresso * 100" [aria-label]="'Aprendendo ' + linha.nome"/>
                  } @else {
                    <mat-progress-bar class="negativo" [value]="linha.progresso * 100"
                      [aria-label]="'Aprendendo ' + linha.nome + ', soma negativa'"/>
                  }
                }
                @case ("sem-formula") {
                  sem fórmula
                }
              }
            </td>
            @for (c of linha.celulas; track $index) {
              <td class="valor" [class]="c.situacao"
                [attr.title]="c.informe === undefined ? null : 'informe: ' + (c.informe | reais)">
                @if (c.valor !== undefined) {
                  <span class="numero">{{ c.valor | reais }}</span>
                  <span class="situacao">{{ situacoes[c.situacao] }}</span>
                } @else if (c.situacao === "sem-formula") {
                  <span class="numero">—</span>
                }
              </td>
            }
            <td class="margem"></td>
          </tr>
        }
      </tbody>
      @if (grupos().length > 0) {
        <tbody class="neutros">
          <tr class="respiro">
            <td [attr.colspan]="anos().length + 4"></td>
          </tr>
          <tr>
            <td class="margem"></td>
            <th scope="colgroup" [attr.colspan]="anos().length + 2" class="titulo-neutros">
              <div>
                Grupos neutros
                <button type="button" class="info" aria-label="O que é um grupo neutro" [matTooltip]="oQueE">i</button>
                @if (parciais().length > 0) {
                  <mat-button-toggle-group [(value)]="quais" hideSingleSelectionIndicator aria-label="Quais grupos neutros mostrar">
                    <mat-button-toggle value="globais">Em todos os exemplos ({{ globais().length }})</mat-button-toggle>
                    <mat-button-toggle value="todos">Todos ({{ grupos().length }})</mat-button-toggle>
                  </mat-button-toggle-group>
                }
              </div>
            </th>
            <td class="margem"></td>
          </tr>
          @for (grupo of visiveis(); track grupo.nome) {
            <tr class="grupo" [class.parcial]="!grupo.global" [class.ultimo]="$last">
              <td class="margem"></td>
              <th scope="row" class="nome">{{ grupo.nome }}</th>
              <td></td>
              @for (c of grupo.celulas; track $index) {
                <td class="valor" [class]="c.situacao">
                  @switch (c.situacao) {
                    @case ("zero") {
                      <span aria-hidden="true">✓</span><span class="cdk-visually-hidden">soma zero</span>
                    }
                    @case ("soma") {
                      <span class="numero">{{ c.valor | reais }}</span>
                    }
                  }
                </td>
              }
              <td class="margem"></td>
            </tr>
          }
          <tr class="respiro">
            <td [attr.colspan]="anos().length + 4"></td>
          </tr>
        </tbody>
      }
    </table>
  `,
  styles: [`
    :host {
      display: block;
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: 12px;
      overflow: auto;
    }

    // a margem alinha a barra com o nome do campo
    mat-progress-bar {
      width: 160px;
      margin: 8px 0;

      &.negativo {
        --mat-progress-bar-active-indicator-color: var(--mat-sys-error);
        --mat-progress-bar-track-color: var(--mat-sys-error-container);
      }
    }

    table {
      width: 100%;
      border-collapse: separate;
      border-spacing: 0;
    }

    // linhas e colunas vazias que afastam a moldura tracejada das bordas da tabela
    .margem {
      min-width: 8px;
      padding: 0;
    }

    thead .margem {
      background: var(--color-surface-header);
    }

    th,
    td {
      padding: 10px 16px;
      text-align: left;
      vertical-align: top;
      border-top: 1px solid var(--color-border);
    }

    thead th {
      border-top: none;
      background: var(--color-surface-header);
      color: var(--color-text-secondary);
      font: var(--mat-sys-label-large);
    }

    thead .ano {
      text-align: right;
      color: var(--color-text);
      font-weight: 700;
    }

    .nome {
      font-weight: normal;
    }

    .formula {
      font-family: monospace;

      // o combo não aumenta a altura da linha
      mat-form-field {
        --mat-form-field-container-height: 36px;
        --mat-form-field-container-vertical-padding: 6px;
        --mat-select-trigger-text-size: var(--mat-sys-body-medium-size);

        width: 144px;
        margin: -8px 0;
      }

      &.ausente {
        font-family: inherit;
        color: var(--color-text-muted);
      }
    }

    // o respiro separa as fórmulas de várias linhas
    mat-option {
      --mat-option-label-text-font: monospace;
      --mat-option-label-text-size: var(--mat-sys-body-medium-size);

      padding-top: 8px;
      padding-bottom: 8px;
    }

    .valor {
      text-align: right;
      white-space: nowrap;

      .numero {
        display: block;
        font-weight: 600;
      }

      .situacao {
        font: var(--mat-sys-label-small);
      }

      &.bate {
        background: #e8f5e9;
        color: #26703a;
      }

      &.previsto {
        background: #fdf0e8;
      }

      &.nao-bate {
        background: #fdecea;
        color: #a51d2d;
      }

      &.sem-formula,
      &.ignorado {
        color: var(--color-text-muted);
      }

      &.zero {
        color: #26703a;
      }

      &.soma .numero {
        display: inline-block;
        padding: 0 8px;
        border-radius: 999px;
        background: #fdf0d5;
        color: #7a4b00;
      }
    }

    .neutros {
      --moldura: 2px dashed var(--color-border);

      .margem,
      .respiro td {
        border-top: none;
      }

      .respiro td {
        height: 8px;
        padding: 0;
      }

      .titulo-neutros {
        border: var(--moldura);
        border-bottom: none;
        border-radius: 10px 10px 0 0;
        background: var(--color-surface-header);
        font: var(--mat-sys-label-large);

        > div {
          display: flex;
          align-items: center;
        }
      }

      mat-button-toggle-group {
        --mat-button-toggle-height: 28px;
        --mat-button-toggle-label-text-size: 13px;

        margin-left: auto;
      }

      .parcial .nome {
        color: var(--color-text-secondary);
      }

      .grupo {
        .nome {
          font-family: monospace;
        }

        > :nth-child(2) {
          border-left: var(--moldura);
        }

        > :nth-last-child(2) {
          border-right: var(--moldura);
        }

        &.ultimo {
          > :not(.margem) {
            border-bottom: var(--moldura);
          }

          > :nth-child(2) {
            border-bottom-left-radius: 10px;
          }

          > :nth-last-child(2) {
            border-bottom-right-radius: 10px;
          }
        }
      }
    }

    .info {
      width: 18px;
      height: 18px;
      padding: 0;
      margin-left: 6px;
      border: 1px solid var(--color-text-muted);
      border-radius: 50%;
      background: var(--color-surface);
      color: var(--color-text-secondary);
      font: italic 700 11px/16px Georgia, serif;
      cursor: help;
    }
  `],
})
export class Matriz {
  /** Os anos do acervo: uma coluna para cada, inclusive os ignorados. */
  readonly anos = input.required<readonly AnoDaMatriz[]>();
  /** O último evento do treino de cada campo, na ordem do informe. */
  readonly aprendizados = input.required<ReadonlyMap<CampoDoInforme, EventoDoTreino>>();
  /** Os grupos neutros dos anos, na ordem de exibição. */
  readonly neutros = input.required<readonly GrupoNeutro[]>();

  /** A soma escolhida pelo usuário em cada campo, pela posição; sem escolha, a melhor. */
  private readonly escolhas = signal<ReadonlyMap<CampoDoInforme, number>>(new Map());

  protected readonly situacoes = SITUACOES;
  protected readonly oQueE = O_QUE_E_GRUPO_NEUTRO;
  protected readonly grupos = computed(() => this.neutros().map(grupo => ({
    nome: grupo.join(" + "),
    global: ehGlobal(this.anos(), grupo),
    celulas: this.anos().map(ano => celulaNeutra(ano, grupo)),
  })));
  protected readonly globais = computed(() => this.grupos().filter(grupo => grupo.global));
  protected readonly parciais = computed(() => this.grupos().filter(grupo => !grupo.global));
  /** Os grupos neutros que o usuário quer ver: só os globais ou todos. */
  protected readonly quais = signal<"globais" | "todos">("globais");
  protected readonly visiveis = computed(() =>
    this.quais() === "todos" ? [...this.globais(), ...this.parciais()] : this.globais());
  protected readonly linhas = computed(() =>
    [...this.aprendizados()].map(([campo, evento]) => this.linha(campo, evento)));

  protected escolhe(campo: CampoDoInforme, posicao: number): void {
    this.escolhas.update(escolhas => new Map([...escolhas, [campo, posicao]]));
  }

  private linha(campo: CampoDoInforme, evento: EventoDoTreino): Linha {
    const nome = CAMPOS[campo].nome;
    switch (evento.tipo) {
      case "aprendido": {
        const { somas } = evento;
        const escolhida = this.escolhas().get(campo) ?? 0;
        const soma = nonUndefined(somas[escolhida], `Sem a soma ${escolhida} de ${campo}`);
        return {
          campo, nome, tipo: "aprendido", formulas: somas.map(escreve), escolhida,
          celulas: this.anos().map(ano => celula(ano, campo, soma)),
        };
      }
      case "aprendendo":
        return {
          campo, nome, tipo: "aprendendo", sinal: evento.sinal, progresso: evento.progresso,
          celulas: this.anos().map(ano => celulaSemSoma(ano, campo, "aprendendo")),
        };
      case "sem-formula":
        return {
          campo, nome, tipo: "sem-formula", celulas: this.anos().map(ano => celulaSemSoma(ano, campo, "sem-formula")),
        };
    }
  }
}
