import { Component } from "@angular/core";
import { computed } from "@angular/core";
import { input } from "@angular/core";
import { linkedSignal } from "@angular/core";
import { MatOption } from "@angular/material/select";
import { MatSelect } from "@angular/material/select";
import { MatTooltip } from "@angular/material/tooltip";
import { CAMPOS } from "../informe-rendimentos-irpf/campo";
import type { CampoDoInforme } from "../informe-rendimentos-irpf/campo";
import type { Summation } from "../subset-sum/summation";
import type { SomasDoAno } from "./acervo-da-previsao";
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

const O_QUE_E_GRUPO_NEUTRO = "Grupo neutro: duas verbas que somam zero no ano, como um provento e o seu estorno. "
  + "Não é campo do informe.";

// a soma negativa sai sem o sinal: o campo do informe é positivo, e o sinal confunde mais do que ajuda
function escreve({ terms }: Summation<string>): string {
  return terms.length === 0 ? "nenhuma verba" : terms.join(" + ");
}

/** A matriz campo × ano: a soma aprendida de cada campo e o valor de cada campo em cada ano. */
@Component({
  imports: [MatOption, MatSelect, MatTooltip, Reais],
  selector: "app-matriz-previsao",
  template: `
    <table>
      <thead>
        <tr>
          <th scope="col">Campo do informe</th>
          <th scope="col">Fórmula aprendida</th>
          @for (ano of anos(); track ano.ano) {
            <th scope="col" class="ano" [class]="ano.papel">{{ ano.ano }}</th>
          }
        </tr>
      </thead>
      <tbody>
        @for (linha of linhas(); track linha.campo) {
          <tr>
            <th scope="row" class="nome">{{ linha.nome }}</th>
            <td class="formula" [class.ausente]="!linha.formula">
              @if (linha.somas.length > 1) {
                <mat-select [value]="linha.escolhida" (valueChange)="escolhe(linha.campo, $event)"
                  [aria-label]="'Soma de ' + linha.nome">
                  @for (soma of linha.somas; track $index) {
                    <mat-option [value]="$index">{{ $index + 1 }} de {{ linha.somas.length }}: {{ soma }}</mat-option>
                  }
                </mat-select>
              } @else {
                {{ linha.formula ?? "sem fórmula" }}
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
          </tr>
        }
      </tbody>
      @if (grupos().length > 0) {
        <tbody class="neutros">
          <tr>
            <th scope="colgroup" [attr.colspan]="anos().length + 2" class="titulo-neutros">
              Grupos neutros
              <button type="button" class="info" aria-label="O que é um grupo neutro" [matTooltip]="oQueE">i</button>
            </th>
          </tr>
          @for (grupo of grupos(); track grupo.nome) {
            <tr>
              <th scope="row" class="nome formula">{{ grupo.nome }}</th>
              <td></td>
              @for (c of grupo.celulas; track $index) {
                <td class="valor" [class]="c.situacao">
                  @switch (c.situacao) {
                    @case ("zero") {
                      <span aria-hidden="true">✓</span><span class="cdk-visually-hidden">soma zero</span>
                    }
                    @case ("ausente") {
                      <span>—</span>
                    }
                    @case ("soma") {
                      <span class="numero">{{ c.valor | reais }}</span>
                    }
                  }
                </td>
              }
            </tr>
          }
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
      overflow: hidden;
    }

    table {
      width: 100%;
      border-collapse: collapse;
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

      &.ausente {
        color: var(--color-text-muted);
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
      border: 2px dashed var(--color-border);
    }

    .titulo-neutros {
      background: var(--color-surface-header);
      font: var(--mat-sys-label-large);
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
  /** As somas aprendidas de cada campo, da melhor para a pior, na ordem do informe; nenhuma no campo sem soma. */
  readonly somas = input.required<ReadonlyMap<CampoDoInforme, SomasDoCampo>>();
  /** Os grupos neutros dos anos, na ordem dos códigos. */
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
    celulas: this.anos().map(ano => celulaNeutra(ano, grupo)),
  })));
  protected readonly linhas = computed(() => [...this.somas()].map(([campo, { somas, incompleta }]) => {
    const escolhida = this.escolhas().get(campo) ?? 0;
    const soma = somas[escolhida];
    return {
      campo,
      nome: CAMPOS[campo],
      somas: somas.map(escreve),
      escolhida,
      formula: soma && escreve(soma),
      incompleta,
      celulas: this.anos().map(ano => celula(ano, campo, soma)),
    };
  }));

  protected escolhe(campo: CampoDoInforme, posicao: number): void {
    this.escolhas.update(escolhas => new Map([...escolhas, [campo, posicao]]));
  }
}
