import { JsonPipe } from "@angular/common";
import { Component } from "@angular/core";
import { computed } from "@angular/core";
import { input } from "@angular/core";
import { model } from "@angular/core";
import { signal } from "@angular/core";
import { MatIconButton } from "@angular/material/button";
import { MatFormField } from "@angular/material/form-field";
import { MatLabel } from "@angular/material/form-field";
import { MatOption } from "@angular/material/select";
import { MatSelect } from "@angular/material/select";
import type { Bases } from "./pagamento";
import type { Cabecalho } from "./pagamento";
import type { DadosExtraidosPagamentoBndes } from "./pagamento";
import type { Previsoes } from "./pagamento";
import { TIPOS_DE_PAGAMENTO } from "./tipo-pagamento";
import type { TipoDePagamento } from "./tipo-pagamento";

/** Um campo a mostrar: o nome amigável e a chave dele no resumo. */
type Campo<T> = readonly [nome: string, chave: keyof T];

// a página sai: ela muda de página para página e não diz nada do pagamento
const EMPREGADO: readonly Campo<Cabecalho>[] = [
  ["Nome", "nome"],
  ["Matrícula", "matricula"],
  ["Cargo", "cargo"],
  ["Função", "funcao"],
  ["Plano/nível/faixa/grau", "plano"],
  ["Lotação", "lotacao"],
  ["Prédio", "predio"],
  ["Admissão", "admissao"],
  ["Dependentes no IR", "dependentesIr"],
];

const EMPRESA_E_CONTA: readonly Campo<Cabecalho>[] = [
  ["Empresa", "empresa"],
  ["CNPJ", "cnpj"],
  ["Banco", "banco"],
  ["Agência", "agencia"],
  ["Conta", "conta"],
];

const PREVISOES: readonly Campo<Previsoes>[] = [
  ["Pagamento líquido", "pagamentoLiquido"],
  ["Remuneração contratual", "remuneracaoContratual"],
  ["Próximo adiantamento", "proximoAdiantamento"],
  ["FGTS a depositar", "fgtsADepositar"],
];

const BASES: readonly Campo<Bases>[] = [
  ["IR", "ir"],
  ["INSS", "inss"],
  ["FGTS", "fgts"],
  ["Associações", "associacoes"],
  ["FAPES", "fapes"],
];

@Component({
  selector: "app-estencil-pagamento-bndes-form",
  imports: [JsonPipe, MatFormField, MatIconButton, MatLabel, MatOption, MatSelect],
  template: `
    @let r = resumo();
    <section class="topo">
      <div class="destaque" [class.oculto]="depurando()">
        <span class="nome">Data do pagamento</span>
        <span class="valor">{{ r.cabecalho.dataPagamento }}</span>
      </div>
      <div class="destaque" [class.oculto]="depurando()">
        <span class="nome">Competência</span>
        <span class="valor">{{ r.cabecalho.competencia }}</span>
      </div>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Tipo do pagamento</mat-label>
        <mat-select [(value)]="tipo">
          <mat-option [value]="undefined">—</mat-option>
          @for (t of tipos; track t.valor) {
            <mat-option [value]="t.valor">{{ t.descricao }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
      <button mat-icon-button class="depuracao" [class.ligada]="depurando()" (click)="depurando.update(d => !d)"
        [attr.aria-pressed]="depurando()" title="Ver JSON">🐞</button>
    </section>

    @if (depurando()) {
      <pre>{{ extraido() | json }}</pre>
    } @else {
      <table class="rubricas">
        <thead>
          <tr>
            <th>Cód.</th>
            <th>Descrição</th>
            <th class="numero">Retro</th>
            <th class="numero">Quant.</th>
            <th class="numero">Proventos</th>
            <th class="numero">Descontos</th>
          </tr>
        </thead>
        <tbody>
          @for (rubrica of r.rubricas; track $index) {
            <tr>
              <td class="codigo">{{ rubrica.codigo }}</td>
              <td>{{ rubrica.descricao }}</td>
              <td class="numero">{{ rubrica.retro }}</td>
              <td class="numero">{{ rubrica.quantidade }}</td>
              <td class="numero">{{ rubrica.proventos }}</td>
              <td class="numero">{{ rubrica.descontos }}</td>
            </tr>
          }
        </tbody>
        <tfoot>
          <tr>
            <th colspan="4">Total</th>
            <td class="numero">{{ r.totais.proventos }}</td>
            <td class="numero">{{ r.totais.descontos }}</td>
          </tr>
        </tfoot>
      </table>

      <section class="quadros">
        <div class="quadro">
          <h3>Previsões</h3>
          <dl>
            @for (campo of previsoes; track campo[1]) {
              <dt>{{ campo[0] }}</dt>
              <dd class="numero">{{ r.previsoes[campo[1]] ?? "—" }}</dd>
            }
          </dl>
        </div>
        <div class="quadro">
          <h3>Bases de cálculo</h3>
          <dl>
            @for (campo of bases; track campo[1]) {
              <dt>{{ campo[0] }}</dt>
              <dd class="numero">{{ r.bases[campo[1]] ?? "—" }}</dd>
            }
          </dl>
        </div>
        <div class="quadro">
          <h3>Empregado</h3>
          <dl>
            @for (campo of empregado; track campo[1]) {
              <dt>{{ campo[0] }}</dt>
              <dd>{{ r.cabecalho[campo[1]] ?? "—" }}</dd>
            }
          </dl>
        </div>
        <div class="quadro">
          <h3>Empresa e conta</h3>
          <dl>
            @for (campo of empresaEConta; track campo[1]) {
              <dt>{{ campo[0] }}</dt>
              <dd>{{ r.cabecalho[campo[1]] ?? "—" }}</dd>
            }
          </dl>
        </div>
      </section>
    }
  `,
  styles: [`
    :host {
      display: flex;
      flex-direction: column;
      gap: 24px;
      width: 100%;
      max-width: 960px;
      margin: 0 auto;
      font: var(--mat-sys-body-medium);
    }

    .topo {
      display: flex;
      align-items: center;
      gap: 40px;
    }

    .destaque {
      display: flex;
      flex-direction: column;
    }

    .nome, dt, th, h3 {
      color: var(--color-text-secondary);
    }

    .destaque .valor {
      font: var(--mat-sys-headline-small);
    }

    mat-form-field {
      width: 260px;
      margin-left: auto;
    }

    // some sem tirar o lugar, para o select e o botão não pularem
    .oculto {
      visibility: hidden;
    }

    .depuracao {
      filter: grayscale(1);
      opacity: .5;
    }

    .depuracao.ligada {
      filter: none;
      opacity: 1;
    }

    pre {
      margin: 0;
      font-size: 12px;
    }

    .numero {
      text-align: right;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }

    .rubricas {
      border-collapse: collapse;
      width: 100%;
    }

    .rubricas th, .rubricas td {
      padding: 6px 12px;
      text-align: left;
    }

    .rubricas th.numero, .rubricas td.numero {
      text-align: right;
    }

    .rubricas thead th {
      font-weight: 600;
      border-bottom: 2px solid var(--color-border);
    }

    .rubricas tbody tr:nth-child(even) {
      background-color: var(--color-surface-header);
    }

    .rubricas tfoot th, .rubricas tfoot td {
      font-weight: 600;
      border-top: 2px solid var(--color-border);
    }

    .rubricas tfoot td {
      color: var(--color-text);
    }

    .codigo {
      color: var(--color-text-secondary);
      font-variant-numeric: tabular-nums;
    }

    .quadros {
      display: grid;
      // os números numa linha, os dados das pessoas na de baixo
      grid-template-columns: 1fr 1fr;
      gap: 16px 32px;
    }

    h3 {
      margin: 0 0 8px;
      font: var(--mat-sys-title-small);
    }

    dl {
      display: grid;
      grid-template-columns: max-content 1fr;
      gap: 4px 16px;
      margin: 0;
    }

    dd {
      margin: 0;
    }
  `],
})
export class EstencilPagamentoBndesForm {
  readonly extraido = input.required<DadosExtraidosPagamentoBndes>();
  readonly tipo = model<TipoDePagamento | undefined>(undefined);
  protected readonly resumo = computed(() => this.extraido().resumo);
  protected readonly depurando = signal(false);
  protected readonly tipos = TIPOS_DE_PAGAMENTO;
  protected readonly previsoes = PREVISOES;
  protected readonly bases = BASES;
  protected readonly empregado = EMPREGADO;
  protected readonly empresaEConta = EMPRESA_E_CONTA;
}
