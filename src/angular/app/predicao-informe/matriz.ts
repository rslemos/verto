import { Component } from "@angular/core";
import { computed } from "@angular/core";
import { input } from "@angular/core";
import { CAMPOS } from "../informe-rendimentos-irpf/campo";
import type { Formula } from "./formula";
import type { CampoNoAno } from "./predicao";
import type { CampoPredito } from "./predicao";
import type { Papel } from "./predicao";
import { reais } from "./reais";

type Situacao = "bate" | "nao-bate" | "previsto" | "sem-formula" | "ignorado";

const SITUACOES: { readonly [S in Situacao]: string } = {
  "bate": "bate",
  "nao-bate": "não bate",
  "previsto": "previsto",
  "sem-formula": "sem fórmula",
  "ignorado": "ignorado",
};

/** Um ano do acervo na matriz, com o papel escolhido pelo usuário. */
export interface AnoDaMatriz {
  readonly ano: number;
  readonly papel: Papel;
}

/** Uma célula da matriz: o valor mostrado, a situação e, no ano predito, o informe real. */
interface Celula {
  readonly valor: string;
  readonly situacao: Situacao;
  readonly informe: string | undefined;
}

function celula(noAno: CampoNoAno | undefined): Celula {
  if (noAno === undefined) return { valor: "", situacao: "ignorado", informe: undefined };
  const { papel, informe, calculado } = noAno;
  const real = informe === undefined ? undefined : reais(informe);
  if (calculado === undefined) return { valor: "—", situacao: "sem-formula", informe: real };
  const valor = reais(calculado);
  if (papel === "predizer") return { valor, situacao: "previsto", informe: real };
  return { valor, situacao: calculado === informe ? "bate" : "nao-bate", informe: real };
}

/** A fórmula escrita: as verbas somadas, com o sinal na frente quando é o oposto da soma. */
function escreve({ sinal, codigos }: Formula): string {
  if (codigos.length === 0) return "nenhuma verba";
  const soma = codigos.join(" + ");
  if (sinal === 1n) return soma;
  return codigos.length === 1 ? `− ${soma}` : `− (${soma})`;
}

/** A matriz campo × ano: a fórmula aprendida de cada campo e o valor de cada campo em cada ano. */
@Component({
  selector: "app-matriz-predicao",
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
            <td class="formula" [class.ausente]="!linha.formula">{{ linha.formula ?? "sem fórmula" }}</td>
            @for (c of linha.celulas; track $index) {
              <td class="valor" [class]="c.situacao" [attr.title]="c.informe && 'informe: ' + c.informe">
                <span class="numero">{{ c.valor }}</span>
                @if (c.situacao !== "sem-formula" && c.situacao !== "ignorado") {
                  <span class="situacao">{{ situacoes[c.situacao] }}</span>
                }
              </td>
            }
          </tr>
        }
      </tbody>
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
    }
  `],
})
export class Matriz {
  /** Os anos do acervo: uma coluna para cada, inclusive os ignorados. */
  readonly anos = input.required<readonly AnoDaMatriz[]>();
  readonly campos = input.required<readonly CampoPredito[]>();

  protected readonly situacoes = SITUACOES;
  protected readonly linhas = computed(() => this.campos().map(({ campo, formula, anos }) => ({
    campo,
    nome: CAMPOS[campo],
    formula: formula && escreve(formula),
    celulas: this.anos().map(({ ano }) => celula(anos.find(a => a.ano === ano))),
  })));
}
