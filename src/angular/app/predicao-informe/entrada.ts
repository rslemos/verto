import { Component } from "@angular/core";
import { computed } from "@angular/core";
import { input } from "@angular/core";
import { model } from "@angular/core";
import { output } from "@angular/core";
import type { AnoDoAcervo } from "./acervo-da-predicao";
import type { Papel } from "./predicao";

const NOMES: { readonly [P in Papel]: string } = { ignorar: "Ignorar", predizer: "Predizer", explicar: "Explicar" };

/** Os papéis que o ano aceita: sem pagamento, só Ignorar; sem informe, não dá para explicar. */
export function papeisDoAno({ pagamentos, informe }: AnoDoAcervo): readonly Papel[] {
  if (pagamentos === 0) return ["ignorar"];
  if (!informe) return ["ignorar", "predizer"];
  return ["ignorar", "predizer", "explicar"];
}

/** O papel de partida: o papel mais forte que o ano aceita. */
export function papelInicial(ano: AnoDoAcervo): Papel {
  return papeisDoAno(ano).at(-1) ?? "ignorar";
}

/** A tela de entrada da predição: o usuário diz o papel de cada ano. */
@Component({
  selector: "app-entrada-predicao",
  template: `
    <h1>Predição do informe de rendimentos</h1>
    <p class="explicacao">
      Diga o papel de cada ano. "Explicar" usa pagamentos e informe; "Predizer" usa só os pagamentos.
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
            @if (ano.pagamentos === 0) {
              <p class="aviso">Faltam dados: nenhum pagamento importado deste ano.</p>
            } @else if (!ano.informe) {
              <p class="aviso">Sem informe importado: não dá para explicar.</p>
            }
          </li>
        }
      </ol>
    }
    <div class="acoes">
      <button type="button" class="aprender" [disabled]="!podeAprender()" (click)="aprende.emit()">
        Aprender e predizer
      </button>
    </div>
  `,
  styles: [`
    :host {
      display: block;
      max-width: 1100px;
      margin: 0 auto;
      padding: 32px;
      color: var(--color-text);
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

    li {
      display: grid;
      grid-template-columns: 220px auto 1fr;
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

      // o rádio cobre o rótulo, invisível: o clique e o teclado são dele, o desenho é do rótulo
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

        &.ignorar {
          background: #5e5c64;
        }

        &.predizer {
          background: #c64600;
        }

        &.explicar {
          background: #1c5fb4;
        }
      }
    }

    .aviso {
      margin: 0;
      font: var(--mat-sys-body-small);
      color: var(--color-text-secondary);
    }

    .acoes {
      display: flex;
      justify-content: flex-end;
      margin-top: 20px;
    }

    .aprender {
      padding: 12px 24px;
      border: none;
      border-radius: 8px;
      background: var(--mat-sys-primary);
      color: white;
      font: var(--mat-sys-title-medium);
      cursor: pointer;

      &:disabled {
        background: var(--color-border);
        color: var(--color-text-muted);
        cursor: default;
      }
    }
  `],
})
export class Entrada {
  readonly anos = input.required<readonly AnoDoAcervo[]>();
  /** O papel de cada ano; o ano que falta no mapa fica em Ignorar. */
  readonly papeis = model.required<ReadonlyMap<number, Papel>>();
  /** O usuário pediu o aprendizado com os papéis escolhidos. */
  readonly aprende = output();

  protected readonly nomes = NOMES;
  protected readonly papeisDoAno = papeisDoAno;
  // sem ano para aprender, não há o que predizer
  protected readonly podeAprender = computed(() => [...this.papeis().values()].includes("explicar"));

  protected papelDo(ano: number): Papel {
    return this.papeis().get(ano) ?? "ignorar";
  }

  protected escolhe(ano: number, papel: Papel): void {
    this.papeis.update(papeis => new Map(papeis).set(ano, papel));
  }

  protected detalhe({ pagamentos, informe }: AnoDoAcervo): string {
    if (pagamentos === 0) return informe ? "só o informe" : "nada importado";
    const quantos = pagamentos === 1 ? "1 pagamento" : `${pagamentos} pagamentos`;
    // ter o informe é a regra e não merece menção
    return informe ? quantos : `${quantos} · sem informe`;
  }
}
