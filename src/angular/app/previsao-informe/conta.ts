import { Component } from "@angular/core";
import { computed } from "@angular/core";
import { input } from "@angular/core";
import { CAMPOS } from "../informe-rendimentos-irpf/campo";
import type { CampoDoInforme } from "../informe-rendimentos-irpf/campo";
import { evaluate } from "../subset-sum/summation";
import type { Summation } from "../subset-sum/summation";
import { Reais } from "../util/reais";
import type { PagamentoDoAcervo } from "./acervo-da-previsao";
import { escreve } from "./matriz";
import type { AnoDaMatriz } from "./matriz";
import { porTipo } from "./tipos-de-pagamento";
import type { PagamentosDoTipo } from "./tipos-de-pagamento";

/** Uma linha da conta: um valor por ano, `undefined` no ano sem valor. */
interface Linha {
  readonly nome: string;
  readonly valores: readonly (bigint | undefined)[];
}

interface LinhaDaVerba extends Linha {
  readonly descricao: string | undefined;
  /** Por ano, em quantos pagamentos de cada tipo a verba aparece. */
  readonly tipos: readonly (readonly PagamentosDoTipo[])[];
}

/** A conta de um campo do informe em cada ano: o valor de cada verba, a soma das verbas e o valor do informe. */
@Component({
  imports: [Reais],
  selector: "app-conta-do-campo",
  template: `
    <section [attr.aria-label]="'Conta de ' + nome()">
      <h2>{{ nome() }}</h2>
      <p>{{ formula() }}</p>
      <table [style.--anos]="anos().length">
        <thead>
          <tr>
            <th scope="col" class="codigo">Verba</th>
            <td class="descricao"></td>
            @for (ano of anos(); track ano.ano) {
              <th scope="col">{{ ano.ano }}</th>
            }
          </tr>
        </thead>
        <tbody>
          @for (linha of verbas(); track linha.nome) {
            <tr class="verba">
              <th scope="row">{{ linha.nome }}</th>
              <td class="descricao">{{ linha.descricao }}</td>
              @for (valor of linha.valores; track $index) {
                <td>
                  {{ valor === undefined ? "" : (valor | reais) }}
                  @for (tipo of linha.tipos[$index]; track tipo.nome) {
                    <span class="tipo">{{ tipo.quantos }}× {{ tipo.nome }}</span>
                  }
                </td>
              }
            </tr>
          }
        </tbody>
        <tfoot>
          @for (linha of totais(); track linha.nome) {
            <tr>
              <th scope="row">{{ linha.nome }}</th>
              <td></td>
              @for (valor of linha.valores; track $index) {
                <td>{{ valor === undefined ? "" : (valor | reais) }}</td>
              }
            </tr>
          }
        </tfoot>
      </table>
    </section>
  `,
  styleUrl: "./colunas.scss",
  styles: [`
    :host {
      display: block;
      margin-top: 16px;
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: 12px;
      overflow: clip;
    }

    // o título e a fórmula ficam à vista na rolagem horizontal, encostados na borda da janela: o -32px desconta a
    // margem da tela. A fórmula quebra na largura da janela, menos a borda do cartão.
    h2,
    p {
      position: sticky;
      left: -32px;
      box-sizing: border-box;
      width: calc(100cqw - 2px);
    }

    h2 {
      margin: 0;
      padding: 16px;
      font: var(--mat-sys-title-medium);
      font-weight: 700;
    }

    p {
      margin: 0;
      padding: 0 16px 16px;
      font-family: monospace;
    }

    table {
      --primeira-coluna: 112px;

      font-variant-numeric: tabular-nums;
    }

    th,
    td {
      padding: 6px 16px;
      text-align: right;
      vertical-align: top;
      white-space: nowrap;
      border-top: 1px solid var(--color-border);
    }

    th:first-child {
      text-align: left;
    }

    thead th,
    thead td {
      background: var(--color-surface-header);
      color: var(--color-text-secondary);
      font: var(--mat-sys-label-large);
    }

    .codigo {
      width: var(--primeira-coluna);
    }

    .tipo {
      display: block;
      color: var(--color-text-secondary);
      font: var(--mat-sys-label-small);
    }

    .verba th {
      font-family: monospace;
      font-weight: normal;
    }

    .descricao {
      width: 428px;
      text-align: left;
      white-space: normal;
      color: var(--color-text-secondary);
    }

    tfoot {
      font-weight: 700;
    }
  `],
})
export class Conta {
  readonly campo = input.required<CampoDoInforme>();
  readonly soma = input.required<Summation<string>>();
  /** Os anos da matriz, inclusive os ignorados, que ficam com a coluna vazia. */
  readonly anos = input.required<readonly AnoDaMatriz[]>();
  /** A descrição de cada verba, pelo código. */
  readonly descricoes = input.required<ReadonlyMap<string, string>>();
  readonly pagamentos = input.required<readonly PagamentoDoAcervo[]>();

  protected readonly nome = computed(() => CAMPOS[this.campo()]);
  protected readonly formula = computed(() => escreve(this.soma()));
  private readonly somasDosAnos = computed(() =>
    this.anos().map(ano => ano.papel === "ignorado" ? undefined : ano.somas));

  // o valor de cada verba sai com o sinal da soma: a coluna soma o valor do campo
  protected readonly verbas = computed((): readonly LinhaDaVerba[] => this.soma().terms.map(codigo => ({
    nome: codigo,
    descricao: this.descricoes().get(codigo),
    tipos: this.anos().map(({ ano, papel }) => papel === "ignorado" ? [] : this.tiposDaVerba(codigo, ano)),
    valores: this.somasDosAnos().map(somas => {
      const valor = somas?.verbas.get(codigo);
      return valor !== undefined && this.soma().negative ? -valor : valor;
    }),
  })));

  protected readonly totais = computed((): readonly Linha[] => [
    {
      nome: "Soma",
      valores: this.somasDosAnos().map(somas =>
        somas && evaluate(this.soma(), codigo => somas.verbas.get(codigo) ?? 0n)),
    },
    { nome: "Informe", valores: this.somasDosAnos().map(somas => somas?.campos.get(this.campo())) },
  ]);

  private tiposDaVerba(codigo: string, ano: number): readonly PagamentosDoTipo[] {
    const quantos = new Map<string, number>();
    for (const pagamento of this.pagamentos()) {
      if (pagamento.ano === ano && pagamento.verbas.has(codigo))
        quantos.set(pagamento.tipo, (quantos.get(pagamento.tipo) ?? 0) + 1);
    }
    return porTipo(quantos);
  }
}
