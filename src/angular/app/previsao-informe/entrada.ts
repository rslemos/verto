import { Component } from "@angular/core";
import { computed } from "@angular/core";
import { input } from "@angular/core";
import { model } from "@angular/core";
import { output } from "@angular/core";
import { MatFabButton } from "@angular/material/button";
import type { AnoDoAcervo } from "./acervo-da-previsao";
import type { LancamentosPorRubrica } from "./acervo-da-previsao";
import type { PagamentosPorTipo } from "./acervo-da-previsao";
import { porTipo } from "./tipos-de-pagamento";
import type { PagamentosDoTipo } from "./tipos-de-pagamento";

/** O papel de um ano, escolhido pelo usuário: exemplo para o treino, ano a prever, ou ignorado. */
export type Papel = "ignorado" | "previsao" | "exemplo";

const NOMES: { readonly [P in Papel]: string } = { ignorado: "Ignorado", previsao: "Previsão", exemplo: "Exemplo" };

/** Os papéis que o ano aceita: sem pagamento, só Ignorado; sem informe, não serve de exemplo. */
export function papeisDoAno({ pagamentos, informe }: AnoDoAcervo): readonly Papel[] {
  if (pagamentos === 0) return ["ignorado"];
  if (!informe) return ["ignorado", "previsao"];
  return ["ignorado", "previsao", "exemplo"];
}

/** O papel de partida: o papel mais forte que o ano aceita. */
export function papelInicial(ano: AnoDoAcervo): Papel {
  return papeisDoAno(ano).at(-1) ?? "ignorado";
}

/** A tela de entrada da previsão: o usuário diz o papel de cada ano. */
@Component({
  imports: [MatFabButton],
  selector: "app-entrada-previsao",
  template: `
    <div class="conteudo">
      <h1>Previsão do informe de rendimentos</h1>
      <p class="explicacao">
        Diga o papel de cada ano. "Exemplo" usa pagamentos e informe; "Previsão" usa só os pagamentos.
      </p>
      @if (anos().length === 0) {
        <p class="vazio">Nenhum pagamento nem informe importado.</p>
      } @else {
        <ol class="anos">
          @for (ano of anos(); track ano.ano) {
            @let opcoes = papeisDoAno(ano);
            <li [class.sem-dados]="ano.pagamentos === 0">
              <div class="ano">
                <span class="numero" [id]="'ano-' + ano.ano">{{ ano.ano }}</span>
                <span class="detalhe">{{ detalhe(ano) }}</span>
              </div>
              <div class="papeis" role="radiogroup" [attr.aria-labelledby]="'ano-' + ano.ano">
                @for (papel of opcoes; track papel) {
                  <label [class]="papel" [class.escolhido]="papelDo(ano.ano) === papel">
                    <input type="radio" [name]="'papel-' + ano.ano" [checked]="papelDo(ano.ano) === papel"
                      (change)="escolhe(ano.ano, papel)">
                    {{ nomes[papel] }}
                  </label>
                }
              </div>
              <div>
                <ul class="tipos" [attr.aria-label]="'Pagamentos de ' + ano.ano">
                  @for (tipo of tiposDo(ano.ano); track tipo.nome) {
                    <li>{{ tipo.quantos }}× <span class="tipo">{{ tipo.nome }}</span></li>
                  }
                </ul>
                @if (ano.pagamentos === 0) {
                  <p class="aviso">Faltam dados: nenhum pagamento importado deste ano.</p>
                } @else if (!ano.informe) {
                  <p class="aviso">Sem informe importado: não serve de exemplo.</p>
                }
              </div>
            </li>
          }
        </ol>
      }
    </div>
    @if (anos().length > 0) {
      <div class="barra">
        <section aria-labelledby="titulo-do-resumo">
          <h2 id="titulo-do-resumo">O que entra no aprendizado</h2>
          @if (podeAprender()) {
            <dl>
              @for (numero of resumo(); track numero.nome) {
                <div>
                  <dt>{{ numero.nome }}</dt>
                  <dd>{{ numero.valor.toLocaleString("pt-BR") }}</dd>
                </div>
              }
            </dl>
          } @else {
            <p class="falta">Escolha ao menos um ano como Exemplo.</p>
          }
        </section>
        @if (podeAprender()) {
          <button matFab extended type="button" (click)="aprende.emit()">
            <svg matButtonIcon viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>
            Aprender e prever
          </button>
        }
      </div>
    }
  `,
  styles: [`
    :host {
      display: flex;
      flex-direction: column;
      min-height: 100%;
      color: var(--color-text);
    }

    .conteudo {
      box-sizing: border-box;
      width: 100%;
      max-width: 1100px;
      margin: 0 auto;
      padding: 32px;
    }

    h1 {
      margin: 0;
      font: var(--mat-sys-headline-small);
      font-weight: 700;
    }

    .explicacao,
    .vazio {
      margin: 4px 0 20px;
      color: var(--color-text-secondary);
    }

    .anos {
      margin: 0;
      padding: 0;
      list-style: none;
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: 12px;
    }

    .anos > li {
      display: grid;
      grid-template-columns: 220px 292px 1fr;
      align-items: center;
      gap: 16px;
      padding: 12px 20px;

      & + li {
        border-top: 1px solid var(--color-border);
      }
    }

    .ano {
      display: flex;
      flex-direction: column;

      .numero {
        font: var(--mat-sys-title-large);
        font-weight: 700;
      }

      .detalhe {
        font: var(--mat-sys-body-small);
        color: var(--color-text-secondary);
      }
    }

    .sem-dados .numero {
      color: var(--color-text-muted);
    }

    .papeis {
      display: flex;

      label {
        width: 96px;
        padding: 8px 0;
        text-align: center;
        border: 1px solid var(--color-border);
        background: var(--color-surface);
        font: var(--mat-sys-label-large);
        cursor: pointer;

        & + label {
          border-left: none;
        }

        &:first-child {
          border-radius: 6px 0 0 6px;
        }

        &:last-child {
          border-radius: 0 6px 6px 0;
        }

        &:has(input:focus-visible) {
          outline: 2px solid var(--mat-sys-primary);
          outline-offset: 1px;
        }
      }

      // o rádio, invisível, cobre o rótulo: o rádio recebe o clique e o teclado, e o rótulo dá a aparência
      label {
        position: relative;
      }

      input {
        position: absolute;
        inset: 0;
        margin: 0;
        opacity: 0;
        cursor: pointer;
      }

      .escolhido {
        color: white;

        &.ignorado {
          background: #5e5c64;
        }

        &.previsao {
          background: #c64600;
        }

        &.exemplo {
          background: #1c5fb4;
        }
      }
    }

    .tipos {
      display: flex;
      flex-wrap: wrap;
      gap: 6px 14px;
      margin: 0;
      padding: 0;
      list-style: none;
      font: var(--mat-sys-body-small);
      font-variant-numeric: tabular-nums;

      + .aviso {
        margin-top: 6px;
      }

      .tipo {
        padding: 1px 8px;
        border: 1px solid var(--color-border);
        border-radius: 999px;
        background: var(--color-surface-header);
      }
    }

    .aviso {
      margin: 0;
      font: var(--mat-sys-body-small);
      color: var(--color-text-secondary);
    }

    .barra {
      position: sticky;
      bottom: 0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 24px;
      box-sizing: border-box;
      min-height: 88px;
      margin-top: auto;
      // a barra ocupa a largura da janela, com o botão alinhado à lista dos anos
      padding: 12px max(32px, 50% - 518px);
      border-top: 1px solid var(--color-border);
      background: var(--color-surface);
    }

    section {
      display: flex;
      align-items: center;
      gap: 32px;
    }

    h2 {
      width: 110px;
      margin: 0;
      font: var(--mat-sys-title-small);
      font-weight: 700;
    }

    dl {
      display: flex;
      gap: 32px;
      margin: 0;

      div {
        display: flex;
        flex-direction: column-reverse;
      }
    }

    dt {
      font: var(--mat-sys-body-small);
      color: var(--color-text-secondary);
    }

    dd {
      margin: 0;
      font: var(--mat-sys-title-large);
      font-weight: 700;
    }

    button {
      --mat-fab-container-color: var(--mat-sys-primary);
      --mat-fab-foreground-color: var(--mat-sys-on-primary);

      svg {
        width: 24px;
        height: 24px;
        fill: currentColor;
      }
    }

    .falta {
      margin: 0;
      font: var(--mat-sys-title-small);
    }
  `],
})
export class Entrada {
  readonly anos = input.required<readonly AnoDoAcervo[]>();
  readonly pagamentos = input.required<PagamentosPorTipo>();
  readonly lancamentos = input.required<LancamentosPorRubrica>();
  /** O papel de cada ano; o ano que falta no mapa fica Ignorado. */
  readonly papeis = model.required<ReadonlyMap<number, Papel>>();
  /** O usuário pediu o aprendizado com os papéis escolhidos. */
  readonly aprende = output();

  protected readonly nomes = NOMES;
  protected readonly papeisDoAno = papeisDoAno;
  // sem exemplo, não há com o que aprender
  protected readonly podeAprender = computed(() => this.anosEm("exemplo").length > 0);

  protected readonly resumo = computed(() => {
    const exemplos = this.anosEm("exemplo");
    const lancamentos = exemplos.flatMap(ano => [...this.lancamentos().get(ano) ?? []]);
    return [
      { nome: "anos de Exemplo", valor: exemplos.length },
      { nome: "anos em Previsão", valor: this.anosEm("previsao").length },
      { nome: "rubricas distintas nos exemplos", valor: new Set(lancamentos.map(([codigo]) => codigo)).size },
      { nome: "lançamentos nos exemplos", valor: lancamentos.reduce((total, [, quantos]) => total + quantos, 0) },
    ];
  });

  private anosEm(papel: Papel): readonly number[] {
    return [...this.papeis()].flatMap(([ano, p]) => p === papel ? [ano] : []);
  }

  protected tiposDo(ano: number): readonly PagamentosDoTipo[] {
    return porTipo(this.pagamentos().get(ano) ?? new Map());
  }

  protected papelDo(ano: number): Papel {
    return this.papeis().get(ano) ?? "ignorado";
  }

  protected escolhe(ano: number, papel: Papel): void {
    this.papeis.update(papeis => new Map(papeis).set(ano, papel));
  }

  protected detalhe({ pagamentos, informe }: AnoDoAcervo): string {
    if (pagamentos === 0) return informe ? "só o informe" : "nada importado";
    const quantos = pagamentos === 1 ? "1 pagamento" : `${pagamentos} pagamentos`;
    // o normal é ter informe: só a falta dele é avisada
    return informe ? quantos : `${quantos} · sem informe`;
  }
}
