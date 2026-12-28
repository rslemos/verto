import { Component } from "@angular/core";
import { computed } from "@angular/core";
import { input } from "@angular/core";
import { model } from "@angular/core";
import { output } from "@angular/core";
import { MatProgressSpinner } from "@angular/material/progress-spinner";
import type { CampoDoInforme } from "../informe-rendimentos-irpf/campo";
import { CAMPOS } from "../informe-rendimentos-irpf/campo";
import type { Aviso } from "./aviso";
import { NOMES_DOS_PAPEIS } from "./entrada";
import { SeletorDePapel } from "./papel";
import type { Formula } from "./formula";
import type { CampoNoAno } from "./predicao";
import type { CampoPredito } from "./predicao";
import type { SemFormula } from "./predicao";
import type { Solucao } from "./predicao";
import type { Papel } from "./predicao";
import { reais } from "./reais";

type Situacao = "bate" | "nao-bate" | "fora-da-curva" | "previsto" | "previsto-com-hapax" | "ausente" | "sem-formula" | "ignorado";

const SITUACOES: { readonly [S in Situacao]: string } = {
  "bate": "bate",
  "nao-bate": "não bate",
  "fora-da-curva": "fora da curva",
  "previsto": "previsto",
  "previsto-com-hapax": "previsto com hapax",
  "ausente": "ausente",
  "sem-formula": "sem fórmula",
  "ignorado": "ignorado",
};

const AVISOS: { readonly [A in Aviso]: string } = {
  "mudou": "recalculado: a fórmula mudou",
  "ha-melhor": "agora há solução melhor",
  "deixou-de-valer": "sua escolha deixou de valer",
};

/** Um ano do acervo na matriz: o papel escolhido e os papéis que o ano aceita. */
export interface AnoDaMatriz {
  readonly ano: number;
  readonly papel: Papel;
  readonly opcoes: readonly Papel[];
}

const SEM_FORMULA: { readonly [S in SemFormula]: string } = {
  "sem-treino": "sem ano em Explicar",
  "sem-informe": "ausente do informe em todos os anos",
  "zerado": "zerado em todos os anos",
  "nao-achada": "nenhuma fórmula achada",
};

/** Uma célula da matriz: o valor mostrado, a situação e o informe real, quando o valor não é o do informe. */
interface Celula {
  readonly valor: string;
  readonly situacao: Situacao;
  readonly informe: string | undefined;
  /** No ano fora da curva: quanto a fórmula dá a mais ou a menos que o informe. */
  readonly diferenca?: string | undefined;
}

export function diferenca(calculado: bigint, informe: bigint | undefined): string | undefined {
  if (informe === undefined) return undefined;
  const d = calculado - informe;
  return d > 0n ? `${reais(d)} a mais` : `${reais(-d)} a menos`;
}

function celula(
  noAno: CampoNoAno | undefined,
  calculado: bigint | undefined,
  foraDaCurva: readonly number[],
  comHapax: readonly number[],
): Celula {
  if (noAno === undefined) return { valor: "", situacao: "ignorado", informe: undefined };
  const { ano, papel, informe } = noAno;
  const real = informe === undefined ? undefined : reais(informe);
  // o ano em Explicar sem o campo fica ignorado neste campo
  if (papel === "explicar" && informe === undefined) return { valor: "—", situacao: "ausente", informe: real };
  if (calculado === undefined) return { valor: "—", situacao: "sem-formula", informe: real };
  const valor = reais(calculado);
  if (papel === "predizer") return { valor, situacao: comHapax.includes(ano) ? "previsto-com-hapax" : "previsto", informe: real };
  if (foraDaCurva.includes(ano)) {
    return { valor, situacao: "fora-da-curva", informe: real, diferenca: diferenca(calculado, informe) };
  }
  return { valor, situacao: calculado === informe ? "bate" : "nao-bate", informe: real };
}

/**
 * A fórmula escrita: as verbas somadas. Sem o sinal: o campo de descontos (ex.: o imposto retido) é o oposto da soma,
 * e o "−" na frente confundia mais do que ajudava.
 */
export function escreve({ codigos }: Formula): string {
  if (codigos.length === 0) return "nenhuma verba";
  // o "+" grudado na verba de antes: a fórmula comprida quebra sempre depois do "+", e as linhas começam por verba
  return codigos.join("\u00a0+ ");
}

/** Quanto o aprendizado de um campo levou: décimos de segundo bastam. */
function duracao(ms: number): string {
  if (ms < 100) return "menos de 0,1 s";
  return `${(ms / 1000).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`;
}

/** Quanto a solução erra: os anos fora da curva e o erro acumulado neles. A solução que explica todos não erra. */
export function erra({ foraDaCurva, erro }: Solucao): string | undefined {
  if (foraDaCurva.length === 0) return undefined;
  const anos = foraDaCurva.length === 1 ? "1 ano fora" : `${foraDaCurva.length} anos fora`;
  return `${anos} · erro ${reais(erro)}`;
}

/**
 * A matriz campo × ano: só números. De cada campo, a solução escolhida ("1 de 2") e o valor dela em cada ano; a
 * fórmula e a troca de solução ficam na conta do campo. O campo ainda em aprendizado aparece com
 * um spinner no lugar da fórmula.
 *
 * O cabeçalho de cada ano tem o papel dele, e o usuário troca o papel ali mesmo: o caso de uso aprende de novo.
 */
@Component({
  selector: "app-matriz-predicao",
  imports: [MatProgressSpinner, SeletorDePapel],
  template: `
    <table [style.--anos]="anos().length">
      <thead>
        <tr>
          <th scope="col" class="campo">Campo do informe</th>
          <th scope="col" class="solucao">Solução</th>
          @for (ano of anos(); track ano.ano) {
            <th scope="col" class="ano" [class]="ano.papel">
              {{ ano.ano }}
              @if (ano.opcoes.length > 1) {
                <app-seletor-de-papel [ano]="ano.ano" [opcoes]="ano.opcoes" [papel]="ano.papel"
                  (papelChange)="trocaPapel(ano.ano, $event)"/>
              } @else {
                <span class="papel">{{ nomesDosPapeis[ano.papel] }}</span>
              }
            </th>
          }
        </tr>
      </thead>
      <tbody>
        @for (linha of linhas(); track linha.campo) {
          <tr>
            <th scope="row" class="nome">
              <button type="button" [attr.aria-expanded]="aberto() === linha.campo" (click)="abre(linha.campo)">{{ linha.nome }}</button>
            </th>
            <td class="formula" [class.ausente]="linha.solucoes === 0">
              @if (linha.solucoes === 0) {
                {{ linha.semFormula }}
              } @else {
                {{ linha.escolhida + 1 }} de {{ linha.solucoes }}
              }
              @if (linha.incompleta) {
                <span class="incompleta">busca incompleta</span>
              }
              @if (linha.aviso; as aviso) {
                <span class="aviso">{{ aviso }}</span>
              }
              @if (linha.tempo; as tempo) {
                <span class="tempo">{{ tempo }}</span>
              }
            </td>
            @for (c of linha.celulas; track $index) {
              <td class="valor" [class]="c.situacao" [attr.title]="c.informe && 'informe: ' + c.informe">
                <span class="numero">{{ c.valor }}</span>
                @if (c.situacao !== "sem-formula" && c.situacao !== "ignorado") {
                  <span class="situacao">{{ situacoes[c.situacao] }}</span>
                }
                @if (c.diferenca) {
                  <span class="diferenca">{{ c.diferenca }}</span>
                }
              </td>
            }
          </tr>
        }
        @for (campo of pendentes(); track campo) {
          <tr>
            <th scope="row" class="nome">{{ nomes[campo] }}</th>
            <td class="formula aprendendo">
              <mat-progress-spinner mode="indeterminate" diameter="16" [aria-label]="'Aprendendo ' + nomes[campo]"/>
              aprendendo…
            </td>
            @for (ano of anos(); track ano.ano) {
              <td class="valor"></td>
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
      /* clip, e não hidden: hidden faz da moldura uma caixa de rolagem, e o cabeçalho grudaria nela, não na tela */
      overflow: clip;
    }

    /* as larguras das colunas são as da conta: os anos das duas tabelas ficam alinhados */
    table {
      table-layout: fixed;
      width: calc(var(--coluna-verba, 112px) + var(--coluna-meio, 240px) + var(--coluna-solucao, 180px)
        + var(--anos) * var(--coluna-ano, 150px));
      min-width: 100%;
      border-collapse: separate;
      border-spacing: 0;
    }

    th,
    td {
      box-sizing: border-box;
    }

    .campo {
      width: calc(var(--coluna-verba, 112px) + var(--coluna-meio, 240px));
    }

    .solucao {
      width: var(--coluna-solucao, 180px);
    }

    /* o campo e a solução ficam parados à esquerda quando a tela rola para os lados */
    tr > :first-child,
    tr > :nth-child(2) {
      position: sticky;
      z-index: 1;
      background: var(--color-surface);
    }

    tr > :first-child {
      left: 0;
    }

    tr > :nth-child(2) {
      left: calc(var(--coluna-verba, 112px) + var(--coluna-meio, 240px));
      box-shadow: inset -1px 0 var(--color-border);
    }

    thead tr > :first-child,
    thead tr > :nth-child(2) {
      z-index: 3;
      background: var(--color-surface-header);
    }

    th,
    td {
      padding: 10px 16px;
      text-align: left;
      vertical-align: top;
      border-top: 1px solid var(--color-border);
    }

    /* grudado no topo da tela ao rolar a matriz comprida */
    /* os títulos ficam embaixo, na linha do papel de cada ano */
    /* o cabeçalho passa por cima das linhas; o canto, por cima das colunas paradas à esquerda */
    thead th {
      position: sticky;
      top: 0;
      vertical-align: bottom;
      z-index: 2;
      border-top: none;
      background: var(--color-surface-header);
      color: var(--color-text-secondary);
      font: var(--mat-sys-label-large);
    }

    /*
     * espaço em cima para a lista dos papéis abrir dentro do cabeçalho, mesmo grudado no topo: com o papel atual no
     * fim da lista, a lista sobe 2 papéis (2 × 32px) acima do botão; o ano (20px) e a margem (4px) já ocupam uma parte,
     * e sobram 6px de folga
     */
    thead .ano {
      padding-top: calc(2 * 32px - 20px - 4px + 6px);
      text-align: right;
      color: var(--color-text);
      font-weight: 700;
      app-seletor-de-papel {
        display: block;
        width: fit-content;
        margin: 4px 0 0 auto;
        font-weight: normal;
      }

      .papel {
        display: block;
        font: var(--mat-sys-label-medium);
        color: var(--color-text-muted);
      }
      &.ignorar {
        color: var(--color-text-muted);
      }
    }

    .nome {
      font-weight: normal;

      /* o nome do campo abre a conta dele, abaixo da matriz */
      button {
        padding: 0;
        border: none;
        background: none;
        color: var(--mat-sys-primary);
        font: inherit;
        text-align: left;
        text-decoration: underline;
        cursor: pointer;

        &[aria-expanded="true"] {
          font-weight: 700;
          text-decoration: none;
        }
      }
    }

    /* estreita: o número da solução e, no campo sem fórmula, o motivo em poucas linhas */
    .formula {

      &.ausente {
        color: var(--color-text-muted);
      }

      .incompleta {
        display: block;
        color: var(--color-text-muted);
      }
      .aviso {
        display: block;
        font: var(--mat-sys-label-medium);
        color: #7a5b00;
      }
      .tempo {
        display: block;
        font: var(--mat-sys-label-small);
        color: var(--color-text-muted);
      }
      &.aprendendo {
        display: flex;
        align-items: center;
        gap: 8px;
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

      .situacao,
      .diferenca {
        font: var(--mat-sys-label-small);
      }

      .diferenca {
        display: block;
      }

      &.bate {
        background: #e8f5e9;
        color: #26703a;
      }

      &.previsto,
      &.previsto-com-hapax {
        background: #fdf0e8;
      }

      &.fora-da-curva {
        background: #fef5d4;
        color: #7a5b00;
      }

      &.nao-bate {
        background: #fdecea;
        color: #a51d2d;
      }

      &.sem-formula,
      &.ausente,
      &.ignorado {
        color: var(--color-text-muted);
      }
    }
  `],
})
export class Matriz {
  /** Os anos do acervo, cada um com o papel escolhido: uma coluna para cada, inclusive os ignorados. */
  readonly anos = input.required<readonly AnoDaMatriz[]>();
  /** Os campos já aprendidos, na ordem do informe. */
  readonly campos = input.required<readonly CampoPredito[]>();
  /** Os campos ainda em aprendizado, depois dos aprendidos. */
  readonly pendentes = input<readonly CampoDoInforme[]>([]);
  /** Quanto o aprendizado de cada campo levou, em milissegundos. */
  readonly tempos = input<ReadonlyMap<CampoDoInforme, number>>(new Map());
  /** O que mudou em cada campo desde o aprendizado anterior. */
  readonly avisos = input<ReadonlyMap<CampoDoInforme, Aviso>>(new Map());

  protected readonly situacoes = SITUACOES;
  protected readonly nomes = CAMPOS;
  protected readonly nomesDosPapeis = NOMES_DOS_PAPEIS;
  /** O usuário trocou o papel de um ano no cabeçalho. */
  readonly papel = output<{ readonly ano: number; readonly papel: Papel }>();
  /** A solução escolhida pelo usuário em cada campo, pelo índice: o usuário escolhe na conta. Sem escolha, a melhor. */
  readonly escolhas = input<ReadonlyMap<CampoDoInforme, number>>(new Map());
  /** O campo com a conta aberta abaixo da matriz. */
  readonly aberto = model<CampoDoInforme | undefined>(undefined);
  protected readonly linhas = computed(() => this.campos().map(({ campo, solucoes, incompleta, semFormula, anos }) => {
    const escolhida = this.escolhas().get(campo) ?? 0;
    const solucao = solucoes[escolhida];
    const ms = this.tempos().get(campo);
    const aviso = this.avisos().get(campo);
    return {
      campo,
      nome: CAMPOS[campo],
      solucoes: solucoes.length,
      semFormula: semFormula === undefined ? "" : SEM_FORMULA[semFormula],
      escolhida,
      incompleta,
      tempo: ms === undefined ? undefined : duracao(ms),
      aviso: aviso === undefined ? undefined : AVISOS[aviso],
      celulas: this.anos().map(({ ano }) => celula(
        anos.find(a => a.ano === ano), solucao?.calculado.get(ano), solucao?.foraDaCurva ?? [], solucao?.comHapax ?? [],
      )),
    };
  }));

  protected abre(campo: CampoDoInforme): void {
    this.aberto.update(aberto => aberto === campo ? undefined : campo);
  }

  protected trocaPapel(ano: number, papel: Papel): void {
    this.papel.emit({ ano, papel });
  }
}
