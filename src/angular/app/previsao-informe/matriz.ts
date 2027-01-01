import { Component } from "@angular/core";
import { computed } from "@angular/core";
import { input } from "@angular/core";
import { model } from "@angular/core";
import { output } from "@angular/core";
import { MatFormField } from "@angular/material/form-field";
import { MatProgressBar } from "@angular/material/progress-bar";
import { MatOption } from "@angular/material/select";
import { MatSelect } from "@angular/material/select";
import { MatSelectTrigger } from "@angular/material/select";
import { CAMPOS } from "../informe-rendimentos-irpf/campo";
import type { CampoDoInforme } from "../informe-rendimentos-irpf/campo";
import { evaluate } from "../subset-sum/summation";
import type { Summation } from "../subset-sum/summation";
import type { PagamentosPorTipo } from "./acervo-da-previsao";
import type { SomasDoAno } from "./acervo-da-previsao";
import { porTipo } from "./tipos-de-pagamento";
import type { PagamentosDoTipo } from "./tipos-de-pagamento";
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

/** As somas escolhidas pelo usuário, pela posição; o campo que falta no mapa fica com a melhor. */
export type Escolhas = ReadonlyMap<CampoDoInforme, number>;

export function somaEscolhida(
  campo: CampoDoInforme, somas: readonly Summation<string>[], escolhas: Escolhas,
): Summation<string> {
  const posicao = escolhas.get(campo) ?? 0;
  return nonUndefined(somas[posicao], `Sem a soma ${posicao} de ${campo}`);
}

// a soma negativa sai sem o sinal: o campo do informe é positivo, e o sinal confunde mais do que ajuda
export function escreve({ terms }: Summation<string>): string {
  return terms.length === 0 ? "nenhuma verba" : terms.join(" + ");
}

/** A matriz campo × ano: a soma aprendida de cada campo e o valor de cada campo em cada ano. */
@Component({
  imports: [MatFormField, MatOption, MatProgressBar, MatSelect, MatSelectTrigger, Reais],
  selector: "app-matriz-previsao",
  template: `
    <table [style.--anos]="anos().length">
      <thead>
        <tr>
          <th scope="col" class="nome">Campo do informe</th>
          <th scope="col" class="formula">Fórmula aprendida</th>
          @for (ano of anos(); track ano.ano) {
            <th scope="col" class="ano" [class]="ano.papel">
              {{ ano.ano }}
              @for (tipo of tiposDo(ano.ano); track tipo.nome) {
                <span class="tipo">{{ tipo.quantos }}× {{ tipo.nome }}</span>
              }
            </th>
          }
        </tr>
      </thead>
      <tbody>
        @for (linha of linhas(); track linha.campo) {
          <tr>
            <th scope="row" class="nome">
              @if (linha.tipo === "aprendido") {
                <button type="button" [attr.aria-pressed]="linha.campo === aberto()" (click)="abre.emit(linha.campo)">
                  {{ linha.nome }}
                </button>
              } @else {
                {{ linha.nome }}
              }
            </th>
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
          </tr>
        }
      </tbody>
    </table>
  `,
  styleUrl: "./colunas.scss",
  styles: [`
    :host {
      display: block;
      // quando os anos não cabem, quem rola é a tela
      min-width: min-content;
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: 12px;
      overflow: clip;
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

    thead .nome {
      width: 300px;
    }

    thead .formula {
      width: 240px;
    }

    thead .ano {
      text-align: right;
      color: var(--color-text);
      font-weight: 700;
    }

    .tipo {
      display: block;
      color: var(--color-text-secondary);
      font: var(--mat-sys-label-small);
      white-space: nowrap;
    }

    tbody .nome {
      font-weight: normal;

      button {
        padding: 0;
        border: none;
        background: none;
        color: var(--mat-sys-primary);
        font: inherit;
        text-align: inherit;
        cursor: pointer;

        &:hover {
          text-decoration: underline;
        }

        &[aria-pressed="true"] {
          font-weight: 700;
        }
      }
    }

    tbody .formula {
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
    }
  `],
})
export class Matriz {
  /** Os anos do acervo: uma coluna para cada, inclusive os ignorados. */
  readonly anos = input.required<readonly AnoDaMatriz[]>();
  /** O último evento do treino de cada campo, na ordem do informe. */
  readonly aprendizados = input.required<ReadonlyMap<CampoDoInforme, EventoDoTreino>>();

  readonly pagamentos = input.required<PagamentosPorTipo>();

  readonly escolhas = model.required<Escolhas>();
  /** O campo com a conta aberta. */
  readonly aberto = input.required<CampoDoInforme | undefined>();
  /** O usuário pediu a conta de um campo. */
  readonly abre = output<CampoDoInforme>();

  protected readonly situacoes = SITUACOES;
  protected readonly linhas = computed(() =>
    [...this.aprendizados()].map(([campo, evento]) => this.linha(campo, evento)));

  protected tiposDo(ano: number): readonly PagamentosDoTipo[] {
    return porTipo(this.pagamentos().get(ano) ?? new Map());
  }

  protected escolhe(campo: CampoDoInforme, posicao: number): void {
    this.escolhas.update(escolhas => new Map([...escolhas, [campo, posicao]]));
  }

  private linha(campo: CampoDoInforme, evento: EventoDoTreino): Linha {
    const nome = CAMPOS[campo];
    switch (evento.tipo) {
      case "aprendido": {
        const { somas } = evento;
        const soma = somaEscolhida(campo, somas, this.escolhas());
        return {
          campo, nome, tipo: "aprendido", formulas: somas.map(escreve), escolhida: somas.indexOf(soma),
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
