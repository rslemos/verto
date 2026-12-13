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
import { Apontavel } from "../../confirmation/apontavel";
import { VisualizadorPdf } from "../../pdf/visualizador";
import { regioes } from "../resumo";
import type { Pdf } from "../../pdf/pdf";
import type { Campo } from "./campo";
import type { Bases } from "./pagamento";
import type { Cabecalho } from "./pagamento";
import type { DadosExtraidosPagamentoBndes } from "./pagamento";
import type { Previsoes } from "./pagamento";
import { TIPOS_DE_PAGAMENTO } from "./tipo-pagamento";
import type { TipoDePagamento } from "./tipo-pagamento";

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
  imports: [Apontavel, JsonPipe, MatFormField, MatIconButton, MatLabel, MatOption, MatSelect, VisualizadorPdf],
  template: `
    @let r = resumo();
    <app-visualizador-pdf [pdf]="pdf()" [regioes]="regioes()" [(apontada)]="apontada"/>
    <div class="conteudo">
    <div class="comprovante">
    <section class="topo">
      <div class="destaque" [class.oculto]="depurando()">
        <span class="nome">Data do pagamento</span>
        <span class="valor" appApontavel="cabecalho.dataPagamento" [(apontada)]="apontada">{{ r.cabecalho.dataPagamento }}</span>
      </div>
      <div class="destaque" [class.oculto]="depurando()">
        <span class="nome">Competência</span>
        <span class="valor" appApontavel="cabecalho.competencia" [(apontada)]="apontada">{{ r.cabecalho.competencia }}</span>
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
              <td class="codigo" [appApontavel]="'rubricas.' + $index + '.codigo'" [(apontada)]="apontada">{{ rubrica.codigo }}</td>
              <td [appApontavel]="'rubricas.' + $index + '.descricao'" [(apontada)]="apontada">{{ rubrica.descricao }}</td>
              <td class="numero" [appApontavel]="'rubricas.' + $index + '.retro'" [(apontada)]="apontada">{{ rubrica.retro }}</td>
              <td class="numero" [appApontavel]="'rubricas.' + $index + '.quantidade'" [(apontada)]="apontada">{{ rubrica.quantidade }}</td>
              <td class="numero" [appApontavel]="'rubricas.' + $index + '.proventos'" [(apontada)]="apontada">{{ rubrica.proventos }}</td>
              <td class="numero" [appApontavel]="'rubricas.' + $index + '.descontos'" [(apontada)]="apontada">{{ rubrica.descontos }}</td>
            </tr>
          }
        </tbody>
        <tfoot>
          <tr>
            <th colspan="4">Total</th>
            <td class="numero" appApontavel="totais.proventos" [(apontada)]="apontada">{{ r.totais.proventos }}</td>
            <td class="numero" appApontavel="totais.descontos" [(apontada)]="apontada">{{ r.totais.descontos }}</td>
          </tr>
        </tfoot>
      </table>

      <section class="quadros">
        <div class="quadro">
          <h3>Previsões</h3>
          <dl>
            @for (campo of previsoes; track campo[1]) {
              <dt>{{ campo[0] }}</dt>
              <dd class="numero" [appApontavel]="'previsoes.' + campo[1]" [(apontada)]="apontada">{{ r.previsoes[campo[1]] ?? "—" }}</dd>
            }
          </dl>
        </div>
        <div class="quadro">
          <h3>Bases de cálculo</h3>
          <dl>
            @for (campo of bases; track campo[1]) {
              <dt>{{ campo[0] }}</dt>
              <dd class="numero" [appApontavel]="'bases.' + campo[1]" [(apontada)]="apontada">{{ r.bases[campo[1]] ?? "—" }}</dd>
            }
          </dl>
        </div>
        <div class="quadro">
          <h3>Empregado</h3>
          <dl>
            @for (campo of empregado; track campo[1]) {
              <dt>{{ campo[0] }}</dt>
              <dd [appApontavel]="'cabecalho.' + campo[1]" [(apontada)]="apontada">{{ r.cabecalho[campo[1]] ?? "—" }}</dd>
            }
          </dl>
        </div>
        <div class="quadro">
          <h3>Empresa e conta</h3>
          <dl>
            @for (campo of empresaEConta; track campo[1]) {
              <dt>{{ campo[0] }}</dt>
              <dd [appApontavel]="'cabecalho.' + campo[1]" [(apontada)]="apontada">{{ r.cabecalho[campo[1]] ?? "—" }}</dd>
            }
          </dl>
        </div>
      </section>
    }
    </div>
    </div>
  `,
  styleUrls: ["../../confirmation/conteudo.scss", "./confirmacao.scss"],
  styles: [`
    mat-form-field {
      width: 260px;
      margin-left: auto;
    }
  `],
})
export class EstencilPagamentoBndesForm {
  readonly extraido = input.required<DadosExtraidosPagamentoBndes>();
  readonly pdf = input.required<Pdf>();
  readonly tipo = model<TipoDePagamento | undefined>(undefined);
  protected readonly resumo = computed(() => this.extraido().resumo);
  protected readonly depurando = signal(false);
  protected readonly regioes = computed(() => regioes(this.extraido().fisico));
  protected readonly apontada = signal<string | undefined>(undefined);
  protected readonly tipos = TIPOS_DE_PAGAMENTO;
  protected readonly previsoes = PREVISOES;
  protected readonly bases = BASES;
  protected readonly empregado = EMPREGADO;
  protected readonly empresaEConta = EMPRESA_E_CONTA;
}
