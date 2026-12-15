import { JsonPipe } from "@angular/common";
import { Component } from "@angular/core";
import { computed } from "@angular/core";
import { inject } from "@angular/core";
import { input } from "@angular/core";
import { model } from "@angular/core";
import { signal } from "@angular/core";
import { MatIconButton } from "@angular/material/button";
import type { Formulario } from "../../estencil";
import { Apontamento } from "../../../confirmation/apontavel";
import { Apontavel } from "../../../confirmation/apontavel";
import { Conteudo } from "../../../confirmation/conteudo";
import type { Pdf } from "../../../pdf/pdf";
import { VisualizadorPdf } from "../../../pdf/visualizador";
import { trechos } from "../../resumo";
import type { Campo } from "../campo";
import type { Cabecalho } from "./ferias";
import type { ComplementoFeriasBndes } from "./ferias";
import type { DadosExtraidosFeriasBndes } from "./ferias";
import type { Recibo } from "./ferias";

const FERIAS: readonly Campo<Cabecalho>[] = [
  ["Período aquisitivo", "periodoAquisitivo"],
  ["Período(s) concedido(s)", "periodosConcedidos"],
];

// do recibo, só o que não repete o cabeçalho
const RECIBO: readonly Campo<Recibo>[] = [
  ["Data da comunicação", "dataComunicacao"],
  ["Situação", "situacao"],
];

// a página sai: o comprovante tem uma só
const EMPREGADO: readonly Campo<Cabecalho>[] = [
  ["Nome", "nome"],
  ["Matrícula", "matricula"],
  ["Cargo", "cargo"],
  ["Função", "funcao"],
  ["Plano/nível/faixa/grau", "plano"],
  ["Lotação", "lotacao"],
];

const EMPRESA_E_CONTA: readonly Campo<Cabecalho>[] = [
  ["Empresa", "empresa"],
  ["Banco", "banco"],
  ["Conta", "conta"],
  ["Data de emissão", "dataEmissao"],
];

@Component({
  selector: "app-estencil-ferias-bndes-form",
  providers: [Apontamento],
  imports: [Apontavel, Conteudo, JsonPipe, MatIconButton, VisualizadorPdf],
  template: `
    @let r = resumo();
    @let f = extraido().fisico;
    @if (pdf(); as pdf) {
      <app-visualizador-pdf [pdf]="pdf" [regioes]="regioes()" [(apontado)]="apontamento.texto"/>
    }
    <app-conteudo>
    <div class="comprovante">
    <section class="topo">
      <div class="destaque" [class.oculto]="depurando()">
        <span class="nome">Data do crédito</span>
        <span class="valor" [appApontavel]="f.cabecalho.dataCredito">{{ r.cabecalho.dataCredito }}</span>
      </div>
      <div class="destaque" [class.oculto]="depurando()">
        <span class="nome">Valor líquido</span>
        <span class="valor numero" [appApontavel]="f.valorLiquido">{{ r.valorLiquido }}</span>
      </div>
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
            <th class="numero">Quant.</th>
            <th class="numero">Proventos</th>
            <th class="numero">Descontos</th>
          </tr>
        </thead>
        <tbody>
          @for (rubrica of r.rubricas; track $index) {
            @let fr = f.rubricas[$index];
            <tr>
              <td class="codigo" [appApontavel]="fr?.codigo">{{ rubrica.codigo }}</td>
              <td [appApontavel]="fr?.descricao">{{ rubrica.descricao }}</td>
              <td class="numero" [appApontavel]="fr?.quantidade">{{ rubrica.quantidade }}</td>
              <td class="numero" [appApontavel]="fr?.proventos">{{ rubrica.proventos }}</td>
              <td class="numero" [appApontavel]="fr?.descontos">{{ rubrica.descontos }}</td>
            </tr>
          }
        </tbody>
        <tfoot>
          <tr>
            <th colspan="3">Total</th>
            <td class="numero" [appApontavel]="f.totais.proventos">{{ r.totais.proventos }}</td>
            <td class="numero" [appApontavel]="f.totais.descontos">{{ r.totais.descontos }}</td>
          </tr>
        </tfoot>
      </table>

      <section class="quadros">
        <div class="quadro">
          <h3>Férias</h3>
          <dl>
            @for (campo of ferias; track campo[1]) {
              <dt>{{ campo[0] }}</dt>
              <dd [appApontavel]="f.cabecalho[campo[1]]">{{ r.cabecalho[campo[1]] ?? "—" }}</dd>
            }
          </dl>
        </div>
        <div class="quadro">
          <h3>Recibo de quitação</h3>
          <dl>
            @for (campo of recibo; track campo[1]) {
              <dt>{{ campo[0] }}</dt>
              <dd [appApontavel]="f.recibo[campo[1]]">{{ r.recibo[campo[1]] ?? "—" }}</dd>
            }
          </dl>
        </div>
        <div class="quadro">
          <h3>Empregado</h3>
          <dl>
            @for (campo of empregado; track campo[1]) {
              <dt>{{ campo[0] }}</dt>
              <dd [appApontavel]="f.cabecalho[campo[1]]">{{ r.cabecalho[campo[1]] ?? "—" }}</dd>
            }
          </dl>
        </div>
        <div class="quadro">
          <h3>Empresa e conta</h3>
          <dl>
            @for (campo of empresaEConta; track campo[1]) {
              <dt>{{ campo[0] }}</dt>
              <dd [appApontavel]="f.cabecalho[campo[1]]">{{ r.cabecalho[campo[1]] ?? "—" }}</dd>
            }
          </dl>
        </div>
      </section>
    }
    </div>
    </app-conteudo>
  `,
  styleUrl: "../confirmacao.scss",
  styles: [`
    .depuracao {
      margin-left: auto;
    }
  `],
})
export class EstencilFeriasBndesForm implements Formulario<DadosExtraidosFeriasBndes, ComplementoFeriasBndes> {
  readonly extraido = input.required<DadosExtraidosFeriasBndes>();
  // o comprovante de férias não pede nada ao usuário: o complemento fica só pelo contrato
  readonly complemento = model.required<ComplementoFeriasBndes>();
  readonly pdf = input<Pdf>();
  protected readonly resumo = computed(() => this.extraido().resumo);
  protected readonly depurando = signal(false);
  protected readonly apontamento = inject(Apontamento);
  protected readonly regioes = computed(() => trechos(this.extraido().fisico));
  protected readonly ferias = FERIAS;
  protected readonly recibo = RECIBO;
  protected readonly empregado = EMPREGADO;
  protected readonly empresaEConta = EMPRESA_E_CONTA;
}
