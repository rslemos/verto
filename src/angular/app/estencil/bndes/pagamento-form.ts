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
import type { Formulario } from "../estencil";
import { Conteudo } from "../../confirmation/conteudo";
import type { Pdf } from "../../pdf/pdf";
import type { Texto } from "../../pdf/pdf";
import { VisualizadorPdf } from "../../pdf/visualizador";
import type { Campo } from "./campo";
import type { Bases } from "./pagamento";
import type { Cabecalho } from "./pagamento";
import type { ComplementoPagamentoBndes } from "./pagamento";
import type { DadosExtraidosPagamentoBndes } from "./pagamento";
import type { Previsoes } from "./pagamento";
import { TIPOS_DE_PAGAMENTO } from "./tipo-pagamento";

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
  imports: [Conteudo, JsonPipe, MatFormField, MatIconButton, MatLabel, MatOption, MatSelect, VisualizadorPdf],
  template: `
    @let r = resumo();
    @let f = extraido().fisico;
    @if (pdf(); as pdf) {
      <app-visualizador-pdf [pdf]="pdf" [apontado]="apontado()"/>
    }
    <app-conteudo>
    <div class="comprovante">
    <section class="topo">
      <div class="destaque" [class.oculto]="depurando()">
        <span class="nome">Data do pagamento</span>
        <span class="valor"
          (mouseenter)="apontado.set(f.cabecalho.dataPagamento)"
          (mouseleave)="apontado.set(undefined)">{{ r.cabecalho.dataPagamento }}</span>
      </div>
      <div class="destaque" [class.oculto]="depurando()">
        <span class="nome">Competência</span>
        <span class="valor"
          (mouseenter)="apontado.set(f.cabecalho.competencia)"
          (mouseleave)="apontado.set(undefined)">{{ r.cabecalho.competencia }}</span>
      </div>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Tipo do pagamento</mat-label>
        <mat-select [value]="complemento().tipo" (valueChange)="complemento.set({ tipo: $event })">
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
            @let fr = f.rubricas[$index];
            <tr>
              <td class="codigo"
                (mouseenter)="apontado.set(fr?.codigo)"
                (mouseleave)="apontado.set(undefined)">{{ rubrica.codigo }}</td>
              <td
                (mouseenter)="apontado.set(fr?.descricao)"
                (mouseleave)="apontado.set(undefined)">{{ rubrica.descricao }}</td>
              <td class="numero"
                (mouseenter)="apontado.set(fr?.retro)"
                (mouseleave)="apontado.set(undefined)">{{ rubrica.retro }}</td>
              <td class="numero"
                (mouseenter)="apontado.set(fr?.quantidade)"
                (mouseleave)="apontado.set(undefined)">{{ rubrica.quantidade }}</td>
              <td class="numero"
                (mouseenter)="apontado.set(fr?.proventos)"
                (mouseleave)="apontado.set(undefined)">{{ rubrica.proventos }}</td>
              <td class="numero"
                (mouseenter)="apontado.set(fr?.descontos)"
                (mouseleave)="apontado.set(undefined)">{{ rubrica.descontos }}</td>
            </tr>
          }
        </tbody>
        <tfoot>
          <tr>
            <th colspan="4">Total</th>
            <td class="numero"
              (mouseenter)="apontado.set(f.totais.proventos)"
              (mouseleave)="apontado.set(undefined)">{{ r.totais.proventos }}</td>
            <td class="numero"
              (mouseenter)="apontado.set(f.totais.descontos)"
              (mouseleave)="apontado.set(undefined)">{{ r.totais.descontos }}</td>
          </tr>
        </tfoot>
      </table>

      <section class="quadros">
        <div class="quadro">
          <h3>Previsões</h3>
          <dl>
            @for (campo of previsoes; track campo[1]) {
              <dt>{{ campo[0] }}</dt>
              <dd class="numero"
                (mouseenter)="apontado.set(f.previsoes[campo[1]])"
                (mouseleave)="apontado.set(undefined)">{{ r.previsoes[campo[1]] ?? "—" }}</dd>
            }
          </dl>
        </div>
        <div class="quadro">
          <h3>Bases de cálculo</h3>
          <dl>
            @for (campo of bases; track campo[1]) {
              <dt>{{ campo[0] }}</dt>
              <dd class="numero"
                (mouseenter)="apontado.set(f.bases[campo[1]])"
                (mouseleave)="apontado.set(undefined)">{{ r.bases[campo[1]] ?? "—" }}</dd>
            }
          </dl>
        </div>
        <div class="quadro">
          <h3>Empregado</h3>
          <dl>
            @for (campo of empregado; track campo[1]) {
              <dt>{{ campo[0] }}</dt>
              <dd
                (mouseenter)="apontado.set(f.cabecalho[campo[1]])"
                (mouseleave)="apontado.set(undefined)">{{ r.cabecalho[campo[1]] ?? "—" }}</dd>
            }
          </dl>
        </div>
        <div class="quadro">
          <h3>Empresa e conta</h3>
          <dl>
            @for (campo of empresaEConta; track campo[1]) {
              <dt>{{ campo[0] }}</dt>
              <dd
                (mouseenter)="apontado.set(f.cabecalho[campo[1]])"
                (mouseleave)="apontado.set(undefined)">{{ r.cabecalho[campo[1]] ?? "—" }}</dd>
            }
          </dl>
        </div>
      </section>
    }
    </div>
    </app-conteudo>
  `,
  styleUrl: "./confirmacao.scss",
  styles: [`
    mat-form-field {
      width: 260px;
      margin-left: auto;
    }
  `],
})
export class EstencilPagamentoBndesForm implements Formulario<DadosExtraidosPagamentoBndes, ComplementoPagamentoBndes> {
  readonly extraido = input.required<DadosExtraidosPagamentoBndes>();
  readonly complemento = model.required<ComplementoPagamentoBndes>();
  readonly pdf = input<Pdf>();
  protected readonly resumo = computed(() => this.extraido().resumo);
  protected readonly depurando = signal(false);
  /** O campo sob o mouse, destacado no PDF. */
  protected readonly apontado = signal<Texto | undefined>(undefined);
  protected readonly tipos = TIPOS_DE_PAGAMENTO;
  protected readonly previsoes = PREVISOES;
  protected readonly bases = BASES;
  protected readonly empregado = EMPREGADO;
  protected readonly empresaEConta = EMPRESA_E_CONTA;
}
