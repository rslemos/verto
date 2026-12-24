import { JsonPipe } from "@angular/common";
import { computed } from "@angular/core";
import { Directive } from "@angular/core";
import { inject } from "@angular/core";
import { input } from "@angular/core";
import { model } from "@angular/core";
import { signal } from "@angular/core";
import { MatIconButton } from "@angular/material/button";
import { Apontamento } from "../../../confirmation/apontavel";
import { Apontavel } from "../../../confirmation/apontavel";
import { Conteudo } from "../../../confirmation/conteudo";
import type { Pdf } from "../../../pdf/pdf";
import { VisualizadorPdf } from "../../../pdf/visualizador";
import type { Formulario } from "../../estencil";
import { trechos } from "../../resumo";
import type { Campo } from "../campo";
import type { Beneficiario } from "./informe-rendimentos";
import type { ComplementoInformeRendimentosBndes } from "./informe-rendimentos";
import type { DadosExtraidosInformeRendimentos } from "./informe-rendimentos";
import type { Exclusivos } from "./informe-rendimentos";
import type { FontePagadora } from "./informe-rendimentos";
import type { Isentos } from "./informe-rendimentos";
import type { Processo } from "./informe-rendimentos";
import type { Responsavel } from "./informe-rendimentos";
import type { Tributaveis } from "./informe-rendimentos";

// O form do informe em qualquer leiaute da Receita. O form de cada leiaute é um componente com este molde e os itens do
// quadro 4 do leiaute, cada um com o número dele.

/** Um item numerado de um quadro: o número dele no informe, o nome curto e a chave. */
export type Item<T> = readonly [numero: string, nome: string, chave: keyof T];

const TRIBUTAVEIS: readonly Item<Tributaveis>[] = [
  ["3.1", "Total dos rendimentos (inclusive férias)", "totalDosRendimentos"],
  ["3.2", "Contribuição previdenciária oficial", "previdenciaOficial"],
  ["3.3", "Previdência complementar e Fapi", "previdenciaComplementar"],
  ["3.4", "Pensão alimentícia", "pensaoAlimenticia"],
  ["3.5", "Imposto retido na fonte", "impostoRetido"],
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

// o molde do componente do form de cada leiaute: o compilador do Angular só aceita no @Component um valor que ele
// resolve sem rodar o código, como estas constantes (um objeto espalhado com ... não serve)

export const PROVIDERS_DO_FORM = [Apontamento];

export const IMPORTS_DO_FORM = [Apontavel, Conteudo, JsonPipe, MatIconButton, VisualizadorPdf];

export const TEMPLATE_DO_FORM = `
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
  `;

export const ESTILOS_DO_FORM = `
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
  `;

/** O form de um leiaute do informe: `I` é o id do estêncil; `K`, os itens do quadro 4 do leiaute. */
@Directive()
export abstract class FormularioDoInformeRendimentos<I extends string, K extends string>
  implements Formulario<DadosExtraidosInformeRendimentos<I, K>, ComplementoInformeRendimentosBndes> {
  readonly extraido = input.required<DadosExtraidosInformeRendimentos<I, K>>();
  // o informe não pede nada ao usuário: o complemento fica só pelo contrato
  readonly complemento = model.required<ComplementoInformeRendimentosBndes>();
  readonly pdf = input<Pdf>();
  protected readonly resumo = computed(() => this.extraido().resumo);
  protected readonly depurando = signal(false);
  protected readonly apontamento = inject(Apontamento);
  protected readonly regioes = computed(() => trechos(this.extraido().fisico));
  protected readonly tributaveis = TRIBUTAVEIS;
  /** O quadro 4, na ordem e com os números do leiaute. */
  protected abstract readonly isentos: readonly Item<Isentos<K>>[];
  protected readonly exclusivos = EXCLUSIVOS;
  protected readonly doProcesso = DO_PROCESSO;
  protected readonly fontePagadora = FONTE_PAGADORA;
  protected readonly beneficiario = BENEFICIARIO;
  protected readonly responsavel = RESPONSAVEL;
}
