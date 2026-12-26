import { Component } from "@angular/core";
import { computed } from "@angular/core";
import { input } from "@angular/core";
import { linkedSignal } from "@angular/core";
import { signal } from "@angular/core";
import { MatButton } from "@angular/material/button";
import { MatOption } from "@angular/material/select";
import { MatSelect } from "@angular/material/select";
import { MatTooltip } from "@angular/material/tooltip";
import { CAMPOS } from "../informe-rendimentos-irpf/campo";
import type { CampoDoInforme } from "../informe-rendimentos-irpf/campo";
import type { Summation } from "../subset-sum/summation";
import type { SomasDoAno } from "./acervo-da-previsao";
import { Formula } from "./formula";
import type { GrupoNeutro } from "./neutros";
import type { SomasDoCampo } from "./treino";
import { Reais } from "../util/reais";

type Situacao = "bate" | "nao-bate" | "previsto" | "sem-formula" | "ignorado";

const SITUACOES: { readonly [S in Situacao]: string } = {
  "bate": "bate",
  "nao-bate": "não bate",
  "previsto": "previsto",
  "sem-formula": "sem fórmula",
  "ignorado": "ignorado",
};

/** Um ano do acervo na matriz, com o papel escolhido pelo usuário; o ano que não é ignorado traz as somas dele. */
export type AnoDaMatriz =
  | { readonly ano: number; readonly papel: "ignorado" }
  | { readonly ano: number; readonly papel: "exemplo" | "previsao"; readonly somas: SomasDoAno };

/** Uma célula da matriz: o valor da soma no ano, a situação e o valor do informe, se o ano tem informe. */
interface Celula {
  readonly valor: bigint | undefined;
  readonly situacao: Situacao;
  readonly informe: bigint | undefined;
}

function celula(ano: AnoDaMatriz, campo: CampoDoInforme, soma: Summation<string> | undefined): Celula {
  if (ano.papel === "ignorado") return { valor: undefined, situacao: "ignorado", informe: undefined };
  const { verbas, campos } = ano.somas;
  const informe = campos?.get(campo);
  const valor = soma?.evaluate(codigo => verbas.get(codigo) ?? 0n);
  if (valor === undefined) return { valor, situacao: "sem-formula", informe };
  if (ano.papel === "previsao") return { valor, situacao: "previsto", informe };
  return { valor, situacao: valor === informe ? "bate" : "nao-bate", informe };
}

/** Uma célula de grupo neutro: a soma do grupo no ano, que pode dar zero, ou nenhuma verba do grupo no ano. */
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
 * O grupo neutro global: zera em algum exemplo, e não deixa diferença em nenhum. O ano em Previsão não conta: só os
 * exemplos restringem o treino.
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
  imports: [Formula, MatButton, MatOption, MatSelect, MatTooltip, Reais],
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
            <td class="formula" [class.ausente]="!linha.formula">
              @if (linha.somas.length > 1) {
                <mat-select [value]="linha.escolhida" (valueChange)="escolhe(linha.campo, $event)"
                  [aria-label]="'Soma de ' + linha.nome">
                  @for (soma of linha.somas; track $index) {
                    <mat-option [value]="$index">{{ $index + 1 }} de {{ linha.somas.length }}: {{ soma }}</mat-option>
                  }
                </mat-select>
              } @else if (linha.formula; as formula) {
                <app-formula [texto]="formula.texto" [termos]="formula.termos"/>
              } @else {
                sem fórmula
              }
              @if (linha.incompleta) {
                <span class="incompleta">busca incompleta</span>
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
              Grupos neutros
              <button type="button" class="info" aria-label="O que é um grupo neutro" [matTooltip]="oQueE">i</button>
            </th>
            <td class="margem"></td>
          </tr>
          @for (grupo of visiveis(); track grupo.nome) {
            @if ($index === globais().length) {
              <tr class="grupo">
                <td class="margem"></td>
                <th scope="colgroup" [attr.colspan]="anos().length + 2" class="titulo-parciais">Neutros só em alguns exemplos</th>
                <td class="margem"></td>
              </tr>
            }
            <tr class="grupo" [class.parcial]="!grupo.global" [class.ultimo]="$last && parciais().length === 0">
              <td class="margem"></td>
              <th scope="row" class="nome formula">{{ grupo.nome }}</th>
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
          @if (parciais().length > 0) {
            <tr class="grupo ultimo">
              <td class="margem"></td>
              <td [attr.colspan]="anos().length + 2" class="expansor">
                <button matButton type="button" [class.aberto]="mostraTodos()" (click)="mostraTodos.set(!mostraTodos())">
                  <svg matButtonIcon viewBox="0 0 24 24" aria-hidden="true"><path d="M16.59 8.59 12 13.17 7.41 8.59 6 10l6 6 6-6z"/></svg>
                  {{ mostraTodos() ? "Esconder" : "Mostrar" }} os grupos neutros só em alguns exemplos ({{ parciais().length }})
                </button>
              </td>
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

    table {
      width: 100%;
      border-collapse: separate;
      border-spacing: 0;
    }

    // as margens dão o respiro da moldura dos grupos neutros: a borda tracejada fica dentro da tabela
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

      // o combo escreve a soma como o texto da coluna
      mat-select {
        --mat-select-trigger-text-font: monospace;
        --mat-select-trigger-text-size: inherit;
        --mat-select-trigger-text-line-height: inherit;
      }

      .incompleta {
        display: block;
        font: var(--mat-sys-label-small);
        color: #7a4b00;
      }

      &.ausente {
        font-family: inherit;
        color: var(--color-text-muted);
      }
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
      }

      .titulo-parciais {
        color: var(--color-text-secondary);
        font: var(--mat-sys-label-medium);
      }

      .parcial .nome {
        color: var(--color-text-secondary);
      }

      .grupo {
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

    .expansor {
      padding: 4px;
      white-space: nowrap;

      svg {
        width: 18px;
        height: 18px;
        fill: currentColor;
        transition: transform var(--mat-sys-motion-duration-short4, 200ms);
      }

      .aberto svg {
        transform: rotate(180deg);
      }
    }
  `],
})
export class Matriz {
  /** Os anos do acervo: uma coluna para cada, inclusive os ignorados. */
  readonly anos = input.required<readonly AnoDaMatriz[]>();
  /** As somas aprendidas de cada campo, da melhor para a pior, na ordem do informe; nenhuma no campo sem soma. */
  readonly somas = input.required<ReadonlyMap<CampoDoInforme, SomasDoCampo>>();
  /** Os grupos neutros dos anos, na ordem em que aparecem. */
  readonly neutros = input.required<readonly GrupoNeutro[]>();

  /** A soma escolhida pelo usuário em cada campo, pela posição; sem escolha, a melhor. Vale até o próximo aprendizado. */
  private readonly escolhas = linkedSignal<ReadonlyMap<CampoDoInforme, number>>(() => {
    this.somas();
    return new Map();
  });

  protected readonly situacoes = SITUACOES;
  protected readonly oQueE = O_QUE_E_GRUPO_NEUTRO;
  protected readonly grupos = computed(() => this.neutros().map(grupo => ({
    nome: grupo.join(" + "),
    global: ehGlobal(this.anos(), grupo),
    celulas: this.anos().map(ano => celulaNeutra(ano, grupo)),
  })));
  protected readonly globais = computed(() => this.grupos().filter(grupo => grupo.global));
  protected readonly parciais = computed(() => this.grupos().filter(grupo => !grupo.global));
  /** O usuário pediu também os grupos que não são globais. */
  protected readonly mostraTodos = signal(false);
  protected readonly visiveis = computed(() =>
    this.mostraTodos() ? [...this.globais(), ...this.parciais()] : this.globais());
  protected readonly linhas = computed(() => [...this.somas()].map(([campo, { somas, incompleta }]) => {
    const escolhida = this.escolhas().get(campo) ?? 0;
    const soma = somas[escolhida];
    return {
      campo,
      nome: CAMPOS[campo],
      somas: somas.map(escreve),
      escolhida,
      formula: soma && { texto: escreve(soma), termos: soma.terms.length },
      incompleta,
      celulas: this.anos().map(ano => celula(ano, campo, soma)),
    };
  }));

  protected escolhe(campo: CampoDoInforme, posicao: number): void {
    this.escolhas.update(escolhas => new Map([...escolhas, [campo, posicao]]));
  }
}
