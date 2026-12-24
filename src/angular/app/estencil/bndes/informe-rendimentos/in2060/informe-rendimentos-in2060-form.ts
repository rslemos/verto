import { JsonPipe } from "@angular/common";
import { Component } from "@angular/core";
import { computed } from "@angular/core";
import { inject } from "@angular/core";
import { input } from "@angular/core";
import { model } from "@angular/core";
import { signal } from "@angular/core";
import { MatIconButton } from "@angular/material/button";
import type { Formulario } from "../../../estencil";
import { Apontamento } from "../../../../confirmation/apontavel";
import { Apontavel } from "../../../../confirmation/apontavel";
import { Conteudo } from "../../../../confirmation/conteudo";
import type { Pdf } from "../../../../pdf/pdf";
import { VisualizadorPdf } from "../../../../pdf/visualizador";
import { trechos } from "../../../resumo";
import type { Campo } from "../../campo";
import type { Beneficiario } from "./informe-rendimentos-in2060";
import type { ComplementoInformeRendimentosBndesIn2060 } from "./informe-rendimentos-in2060";
import type { DadosExtraidosInformeRendimentosBndesIn2060 } from "./informe-rendimentos-in2060";
import type { Exclusivos } from "./informe-rendimentos-in2060";
import type { FontePagadora } from "./informe-rendimentos-in2060";
import type { Isentos } from "./informe-rendimentos-in2060";
import type { Processo } from "./informe-rendimentos-in2060";
import type { Responsavel } from "./informe-rendimentos-in2060";
import type { Tributaveis } from "./informe-rendimentos-in2060";

/** Um item numerado de um quadro: o número dele no informe, o nome curto e a chave. */
type Item<T> = readonly [numero: string, nome: string, chave: keyof T];

const TRIBUTAVEIS: readonly Item<Tributaveis>[] = [
  ["3.1", "Total dos rendimentos (inclusive férias)", "totalDosRendimentos"],
  ["3.2", "Contribuição previdenciária oficial", "previdenciaOficial"],
  ["3.3", "Previdência complementar e Fapi", "previdenciaComplementar"],
  ["3.4", "Pensão alimentícia", "pensaoAlimenticia"],
  ["3.5", "Imposto retido na fonte", "impostoRetido"],
];

// o item 9 aparece com a descrição dada pela fonte pagadora junto do nome
const ISENTOS: readonly Item<Isentos>[] = [
  ["4.1", "Aposentadoria (65 anos ou mais)", "aposentadoria65Anos"],
  ["4.2", "13º da aposentadoria (65 anos ou mais)", "decimoTerceiroDaAposentadoria65Anos"],
  ["4.3", "Diárias e ajudas de custo", "diariasEAjudasDeCusto"],
  ["4.4", "Moléstia grave ou acidente em serviço", "molestiaGrave"],
  ["4.5", "Lucros e dividendos", "lucrosEDividendos"],
  ["4.6", "Titular ou sócio de microempresa", "microempresa"],
  ["4.7", "Indenizações por rescisão", "indenizacoes"],
  ["4.8", "Juros de mora", "jurosDeMora"],
  ["4.9", "Outros", "outros"],
];

const EXCLUSIVOS: readonly Item<Exclusivos>[] = [
  ["5.1", "13º salário", "decimoTerceiro"],
  ["5.2", "Imposto retido sobre o 13º", "impostoRetidoSobreODecimoTerceiro"],
  ["5.3", "Outros", "outros"],
];

const DO_PROCESSO: readonly Item<Processo>[] = [
  ["1", "Total dos rendimentos tributáveis", "totalTributavel"],
  ["2", "Exclusão", "exclusao"],
  ["3", "Contribuição previdenciária oficial", "previdenciaOficial"],
  ["4", "Pensão alimentícia", "pensaoAlimenticia"],
  ["5", "Imposto retido na fonte", "impostoRetido"],
  ["6", "Isentos por moléstia grave", "isentosMolestiaGrave"],
];

const FONTE_PAGADORA: readonly Campo<FontePagadora>[] = [
  ["Nome", "nome"],
  ["CNPJ", "cnpj"],
];

const BENEFICIARIO: readonly Campo<Beneficiario>[] = [
  ["Nome", "nome"],
  ["CPF", "cpf"],
  ["Natureza do rendimento", "natureza"],
];

const RESPONSAVEL: readonly Campo<Responsavel>[] = [
  ["Nome", "nome"],
  ["Data", "data"],
];

@Component({
  selector: "app-estencil-informe-rendimentos-bndes-in2060-form",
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
        <span class="nome">Ano-calendário</span>
        <span class="valor" [appApontavel]="f.cabecalho.anoCalendario">{{ r.cabecalho.anoCalendario }}</span>
      </div>
      <div class="destaque" [class.oculto]="depurando()">
        <span class="nome">Exercício</span>
        <span class="valor" [appApontavel]="f.cabecalho.exercicio">{{ r.cabecalho.exercicio }}</span>
      </div>
      <button mat-icon-button class="depuracao" [class.ligada]="depurando()" (click)="depurando.update(d => !d)"
        [attr.aria-pressed]="depurando()" title="Ver JSON">🐞</button>
    </section>

    @if (depurando()) {
      <pre>{{ extraido() | json }}</pre>
    } @else {
      <section>
        <h3>Rendimentos tributáveis, deduções e imposto retido</h3>
        <table class="rubricas">
          <tbody>
            @for (item of tributaveis; track item[0]) {
              <tr>
                <td class="codigo">{{ item[0] }}</td>
                <td>{{ item[1] }}</td>
                <td class="numero" [appApontavel]="f.tributaveis[item[2]]">{{ r.tributaveis[item[2]] ?? "—" }}</td>
              </tr>
            }
          </tbody>
        </table>
      </section>

      <section>
        <h3>Rendimentos isentos e não tributáveis</h3>
        <table class="rubricas">
          <tbody>
            @for (item of isentos; track item[0]) {
              <tr>
                <td class="codigo">{{ item[0] }}</td>
                <td>{{ item[1] }}@if (item[2] === "outros" && r.isentos.descricaoDosOutros) {:
                  <span [appApontavel]="f.isentos.descricaoDosOutros">{{ r.isentos.descricaoDosOutros }}</span>
                }</td>
                <td class="numero" [appApontavel]="f.isentos[item[2]]">{{ r.isentos[item[2]] ?? "—" }}</td>
              </tr>
            }
          </tbody>
        </table>
      </section>

      <section>
        <h3>Rendimentos sujeitos à tributação exclusiva</h3>
        <table class="rubricas">
          <tbody>
            @for (item of exclusivos; track item[0]) {
              <tr>
                <td class="codigo">{{ item[0] }}</td>
                <td>{{ item[1] }}</td>
                <td class="numero" [appApontavel]="f.exclusivos[item[2]]">{{ r.exclusivos[item[2]] ?? "—" }}</td>
              </tr>
            }
          </tbody>
        </table>
      </section>

      @for (processo of r.processos; track $index) {
        @let fp = f.processos[$index];
        <section>
          <h3 [appApontavel]="fp?.numero">Rendimentos recebidos acumuladamente: {{ processo.numero }}</h3>
          <p class="nota">
            <span [appApontavel]="fp?.natureza">{{ processo.natureza }}</span>
            · <span [appApontavel]="fp?.meses">{{ processo.meses }}</span> meses
          </p>
          <table class="rubricas">
            <tbody>
              @for (item of doProcesso; track item[0]) {
                <tr>
                  <td class="codigo">{{ item[0] }}</td>
                  <td>{{ item[1] }}</td>
                  <td class="numero" [appApontavel]="fp?.[item[2]]">{{ processo[item[2]] ?? "—" }}</td>
                </tr>
              }
            </tbody>
          </table>
        </section>
      }

      <section>
        <h3>Informações complementares</h3>
        @for (linha of r.informacoesComplementares; track $index) {
          <p class="nota" [appApontavel]="f.informacoesComplementares[$index]">{{ linha }}</p>
        } @empty {
          <p class="nota">—</p>
        }
      </section>

      <section class="quadros">
        <div class="quadro">
          <h3>Fonte pagadora</h3>
          <dl>
            @for (campo of fontePagadora; track campo[1]) {
              <dt>{{ campo[0] }}</dt>
              <dd [appApontavel]="f.fontePagadora[campo[1]]">{{ r.fontePagadora[campo[1]] ?? "—" }}</dd>
            }
          </dl>
        </div>
        <div class="quadro">
          <h3>Beneficiário</h3>
          <dl>
            @for (campo of beneficiario; track campo[1]) {
              <dt>{{ campo[0] }}</dt>
              <dd [appApontavel]="f.beneficiario[campo[1]]">{{ r.beneficiario[campo[1]] ?? "—" }}</dd>
            }
          </dl>
        </div>
        <div class="quadro">
          <h3>Responsável pelas informações</h3>
          <dl>
            @for (campo of responsavel; track campo[1]) {
              <dt>{{ campo[0] }}</dt>
              <dd [appApontavel]="f.responsavel[campo[1]]">{{ r.responsavel[campo[1]] ?? "—" }}</dd>
            }
          </dl>
        </div>
      </section>
    }
    </div>
    </app-conteudo>
  `,
  styleUrl: "../../confirmacao.scss",
  styles: [`
    .depuracao {
      margin-left: auto;
    }

    .nota {
      margin: 8px 0 0;
    }

    // as tabelas dos quadros, uma embaixo da outra, com as colunas alinhadas
    .rubricas {
      table-layout: fixed;
    }

    .rubricas td.codigo {
      width: 48px;
    }

    .rubricas td.numero {
      width: 160px;
    }
  `],
})
export class EstencilInformeRendimentosBndesIn2060Form
  implements Formulario<DadosExtraidosInformeRendimentosBndesIn2060, ComplementoInformeRendimentosBndesIn2060> {
  readonly extraido = input.required<DadosExtraidosInformeRendimentosBndesIn2060>();
  // o informe não pede nada ao usuário: o complemento fica só pelo contrato
  readonly complemento = model.required<ComplementoInformeRendimentosBndesIn2060>();
  readonly pdf = input<Pdf>();
  protected readonly resumo = computed(() => this.extraido().resumo);
  protected readonly depurando = signal(false);
  protected readonly apontamento = inject(Apontamento);
  protected readonly regioes = computed(() => trechos(this.extraido().fisico));
  protected readonly tributaveis = TRIBUTAVEIS;
  protected readonly isentos = ISENTOS;
  protected readonly exclusivos = EXCLUSIVOS;
  protected readonly doProcesso = DO_PROCESSO;
  protected readonly fontePagadora = FONTE_PAGADORA;
  protected readonly beneficiario = BENEFICIARIO;
  protected readonly responsavel = RESPONSAVEL;
}
