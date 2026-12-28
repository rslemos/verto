import { Component } from "@angular/core";
import { computed } from "@angular/core";
import { input } from "@angular/core";
import { model } from "@angular/core";
import { output } from "@angular/core";
import type { AnoDoAcervo } from "./acervo";
import type { PagamentosPorTipo } from "./acervo";
import type { RubricasDoAno } from "./acervo";
import type { Papel } from "./predicao";
import { piorCaso } from "./predicao";
import { porTipo } from "./tipo";

export const NOMES_DOS_PAPEIS: { readonly [P in Papel]: string } = { ignorar: "Ignorar", predizer: "Predizer", explicar: "Explicar" };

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

/** Uma duração longa, arredondada: segundos, minutos ou horas. */
function duracao(ms: number): string {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s} s`;
  const min = Math.round(s / 60);
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`;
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
        @for (ano of visiveis(); track ano.ano) {
          @let opcoes = papeisDoAno(ano);
          <li [class.sem-dados]="ano.pagamentos === 0">
            <span class="ano" [id]="'ano-' + ano.ano">{{ ano.ano }}</span>
            <div class="papeis" role="radiogroup" [attr.aria-labelledby]="'ano-' + ano.ano">
              @for (papel of opcoes; track papel) {
                <label [class]="papel" [class.escolhido]="papelDo(ano.ano) === papel">
                  <input type="radio" [name]="'papel-' + ano.ano" [checked]="papelDo(ano.ano) === papel"
                    (change)="escolhe(ano.ano, papel)">
                  {{ nomes[papel] }}
                </label>
              }
            </div>
            <ul class="tipos" [attr.aria-label]="'Pagamentos de ' + ano.ano">
              @for (t of tiposDo(ano.ano); track t.tipo) {
                <li><span class="quantos">{{ t.quantos }}× </span><span class="tipo">{{ t.tipo }}</span></li>
              }
            </ul>
            <div class="rubricas">
              @if (rubricas().get(ano.ano); as r) {
                <span class="lancamentos">{{ r.lancamentos }} {{ r.lancamentos === 1 ? "lançamento" : "lançamentos" }}</span>
                <span class="distintas">
                  {{ r.codigos.size }} {{ r.codigos.size === 1 ? "rubrica distinta" : "rubricas distintas" }}
                </span>
                @if (hapax().get(ano.ano); as n) {
                  <span class="hapax">{{ n === 1 ? "1 hapax legomenon" : n + " hapax legomena" }}</span>
                }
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
      @if (escondidos() > 0) {
        <p class="anteriores">
          <button type="button" class="revelar" (click)="revela()">
            {{ escondidos() === 1 ? "Mostrar o ano anterior" : "Mostrar os " + escondidos() + " anos anteriores" }}
          </button>
        </p>
      }
    }
    <div class="acoes">
      <section class="resumo" aria-labelledby="titulo-resumo">
        <h2 id="titulo-resumo">O que entra no aprendizado</h2>
        <dl>
          @for (item of resumo().itens; track item.rotulo) {
            <div><dt>{{ item.rotulo }}</dt><dd>{{ item.numero }}</dd></div>
          }
        </dl>
        @if (resumo().treinos > 0) {
          <p class="estimativa">
            Pior caso: até {{ resumo().duracao }} ({{ resumo().campos }} campos × {{ resumo().treinos === 1 ? "1 treino" : resumo().treinos + " treinos" }}).
            Na prática, a busca poda quase tudo, e com mais anos ela poda mais.
          </p>
        }
      </section>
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

    /* as colunas são da lista inteira: os pagamentos começam no mesmo ponto, com 2 ou 3 papéis no ano */
    .anos {
      display: grid;
      grid-template-columns: 100px auto 1fr auto;
      margin: 0;
      padding: 0;
      list-style: none;
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: 12px;
    }

    .anos > li {
      display: grid;
      grid-column: 1 / -1;
      grid-template-columns: subgrid;
      align-items: center;
      gap: 4px 16px;
      padding: 12px 20px;

      & + li {
        border-top: 1px solid var(--color-border);
      }
    }

    /* "12× (mensal)": o número fora do chip, o tipo dentro; os números alinham entre os anos */
    /* um respiro a mais entre os papéis e os pagamentos */
    .tipos {
      display: flex;
      flex-wrap: wrap;
      gap: 6px 14px;
      margin: 0 0 0 16px;
      padding: 0;
      list-style: none;
      font: var(--mat-sys-body-small);

      .quantos {
        font-variant-numeric: tabular-nums;
        font-weight: 600;
      }

      .tipo {
        padding: 1px 8px;
        border: 1px solid var(--color-border);
        border-radius: 999px;
        background: var(--color-surface-header);
      }
    }

    .ano {
      font: var(--mat-sys-title-large);
      font-weight: 700;
    }

    .sem-dados .ano {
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

    .rubricas {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      font-variant-numeric: tabular-nums;

      .lancamentos {
        font: var(--mat-sys-label-large);
      }

      .distintas,
      .hapax {
        font: var(--mat-sys-body-small);
        color: var(--color-text-secondary);
      }
    }

    .aviso {
      grid-column: 2 / -1;
      margin: 0;
      font: var(--mat-sys-body-small);
      color: var(--color-text-secondary);
    }

    .anteriores {
      margin: 8px 0 0;
    }

    .revelar {
      padding: 0;
      border: none;
      background: none;
      color: var(--mat-sys-primary);
      font: inherit;
      text-decoration: underline;
      cursor: pointer;
    }

    .acoes {
      display: flex;
      align-items: center;
      gap: 20px;
      margin-top: 20px;
    }

    .resumo {
      flex-grow: 1;
      padding: 14px 18px;
      border: 1px solid var(--color-border);
      border-radius: 12px;
      background: var(--color-surface);

      h2 {
        margin: 0 0 8px;
        font: var(--mat-sys-title-small);
        font-weight: 700;
      }

      dl {
        display: flex;
        gap: 32px;
        margin: 0;
      }

      /* o número em destaque, o rótulo embaixo */
      dl > div {
        display: flex;
        flex-direction: column-reverse;
      }

      dd {
        margin: 0;
        font: var(--mat-sys-headline-small);
        font-weight: 700;
        font-variant-numeric: tabular-nums;
      }

      dt {
        font: var(--mat-sys-body-small);
        color: var(--color-text-secondary);
      }

      .estimativa {
        margin: 10px 0 0;
        padding-top: 8px;
        border-top: 1px solid var(--color-border);
        font: var(--mat-sys-body-small);
        color: var(--color-text-secondary);
      }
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
  /** Quantos pagamentos de cada tipo cada ano tem. */
  readonly pagamentos = input<PagamentosPorTipo>(new Map());
  /** As rubricas de cada ano. */
  readonly rubricas = input<ReadonlyMap<number, RubricasDoAno>>(new Map());
  /** O papel de cada ano; o ano que falta no mapa fica em Ignorar. */
  readonly papeis = model.required<ReadonlyMap<number, Papel>>();
  /** Quantos anos, dos mais recentes, a lista mostra; os escondidos ficam em Ignorar. */
  readonly mostrados = model.required<number>();
  /** O usuário pediu o aprendizado com os papéis escolhidos. */
  readonly aprende = output();

  protected readonly visiveis = computed(() => this.anos().slice(0, this.mostrados()));
  /** Quantos anos antigos ainda estão escondidos, até 5: o link revela esses. */
  protected readonly escondidos = computed(() => Math.min(5, this.anos().length - this.mostrados()));

  protected readonly nomes = NOMES_DOS_PAPEIS;
  protected readonly papeisDoAno = papeisDoAno;
  // sem ano para aprender, não há o que predizer
  protected readonly podeAprender = computed(() => [...this.papeis().values()].includes("explicar"));

  /**
   * Os hapax de cada ano a predizer: os códigos do ano que nenhum ano em Explicar tem. Nenhuma fórmula leva esses
   * códigos em conta. Cada ano a predizer tem os seus, sem olhar os outros anos a predizer.
   */
  protected readonly hapax = computed(() => {
    const papeis = this.papeis();
    const rubricas = this.rubricas();
    const explicados = new Set([...rubricas]
      .filter(([ano]) => papeis.get(ano) === "explicar")
      .flatMap(([, r]) => [...r.codigos]));
    return new Map([...rubricas]
      .filter(([ano]) => papeis.get(ano) === "predizer")
      .map(([ano, r]) => [ano, [...r.codigos].filter(codigo => !explicados.has(codigo)).length] as const));
  });

  protected readonly resumo = computed(() => {
    const papeis = [...this.papeis().values()];
    const explicar = papeis.filter(p => p === "explicar").length;
    const { treinos, campos, ms } = piorCaso(explicar);
    // o número em destaque, o rótulo no número certo; sem nenhum, a palavra: o resumo tem espaço, e não se repete
    const item = (n: number, singular: string, plural: string) =>
      ({ numero: n === 0 ? "nenhum" : String(n), rotulo: n === 1 || n === 0 ? singular : plural });
    return {
      itens: [
        item(explicar, "ano em Explicar", "anos em Explicar"),
        item(papeis.filter(p => p === "predizer").length, "ano a predizer", "anos a predizer"),
        item(treinos, "treino por campo", "treinos por campo"),
      ],
      treinos,
      campos,
      duracao: duracao(ms),
    };
  });

  protected tiposDo(ano: number) {
    return porTipo(this.pagamentos().get(ano) ?? new Map());
  }

  protected papelDo(ano: number): Papel {
    return this.papeis().get(ano) ?? "ignorar";
  }

  /** O usuário revela os anos mais antigos: cada um chega no papel de partida, como os da primeira abertura. */
  protected revela(): void {
    const revelados = this.anos().slice(this.mostrados(), this.mostrados() + this.escondidos());
    this.mostrados.update(n => n + revelados.length);
    this.papeis.update(papeis => new Map([...papeis, ...revelados.map(ano => [ano.ano, papelInicial(ano)] as const)]));
  }

  protected escolhe(ano: number, papel: Papel): void {
    this.papeis.update(papeis => new Map(papeis).set(ano, papel));
  }
}
