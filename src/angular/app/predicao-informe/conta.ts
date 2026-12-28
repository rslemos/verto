import { Component } from "@angular/core";
import { computed } from "@angular/core";
import { input } from "@angular/core";
import { model } from "@angular/core";
import { MatCheckbox } from "@angular/material/checkbox";
import { CAMPOS } from "../informe-rendimentos-irpf/campo";
import type { Comprovantes } from "./acervo";
import { hapax } from "./hapax";
import type { Hapax } from "./hapax";
import { ondeAparece } from "./comprovantes";
import { quantosPorTipo } from "./comprovantes";
import { diferenca } from "./matriz";
import { erra } from "./matriz";
import { escreve } from "./matriz";
import type { CampoNoAno } from "./predicao";
import type { CampoPredito } from "./predicao";
import { reais } from "./reais";
import type { Somado } from "./somados";
import type { SomasDoAno } from "./somas";
import { contaTipos } from "./tipo";

/** Uma linha da conta: o nome e um texto por ano. */
interface Linha {
  readonly nome: string;
  /** A descrição da rubrica; vazia nas linhas da soma, do informe e da diferença. */
  readonly descricao: string;
  /** Em quantos pagamentos de cada ano a verba aparece, por tipo, coluna a coluna; só nas linhas das verbas. */
  readonly pagamentos?: readonly string[];
  readonly classe: string;
  readonly valores: readonly string[];
}

/**
 * A conta de um campo com a solução escolhida: o valor de cada verba da fórmula, ano a ano, a soma delas e o informe.
 * O valor de cada verba vem com o sinal da fórmula: o campo de descontos soma as verbas trocadas de sinal.
 *
 * As soluções do campo ficam em cartões, lado a lado, com rolagem horizontal; o cartão escolhido dá a conta.
 */
@Component({
  selector: "app-conta-do-campo",
  imports: [MatCheckbox],
  template: `
    <section [attr.aria-label]="'Conta de ' + nome()">
      <h2>{{ nome() }}: a conta</h2>
      @if (formula()) {
        <div class="solucoes" role="radiogroup" [attr.aria-label]="'Soluções de ' + nome()">
          @for (s of solucoes(); track $index) {
            <!-- não é um botão: o texto do botão não se seleciona, e o usuário copia a fórmula do cartão -->
            <div role="radio" class="solucao" tabindex="0" [attr.aria-checked]="$index === escolhida()"
              (click)="clica($index)" (keydown.enter)="escolhida.set($index)"
              (keydown.space)="$event.preventDefault(); escolhida.set($index)">
              <span class="escrita">{{ s.formula }}</span>
              <span class="posicao">{{ $index + 1 }} de {{ solucoes().length }}</span>
              <span class="resumo">{{ s.resumo }}</span>
            </div>
          }
        </div>
        <div class="tabela">
          <table [style.--anos]="cabecalho().length">
            <thead>
              <tr>
                <th scope="col" class="verba">Verba</th>
                <!-- a coluna da descrição não tem título: a descrição se explica sozinha -->
                <td class="meio"></td>
                @for (ano of cabecalho(); track ano.ano) {
                  <th scope="col" class="ano">
                    {{ ano.ano }}
                    <span class="pagamentos">{{ ano.pagamentos }}</span>
                  </th>
                }
              </tr>
            </thead>
            <tbody>
              @for (linha of linhas(); track linha.nome) {
                <tr [class]="linha.classe">
                  <th scope="row">{{ linha.nome }}</th>
                  <td class="descricao">{{ linha.descricao }}</td>
                  @for (valor of linha.valores; track $index) {
                    @if (linha.classe === "soma") {
                      <!-- o papel do ano na soma: a cor mostra, e o texto fica para o leitor de tela -->
                      @let ano = cabecalho()[$index];
                      <td [class]="ano?.classe"><span class="oculto">{{ ano?.papel }} </span>{{ valor }}</td>
                    } @else {
                      @let pagamentos = linha.pagamentos?.[$index];
                      <td>
                        {{ valor }}
                        @if (pagamentos) {
                          <span class="pagamentos-da-verba">{{ pagamentos }}</span>
                        }
                      </td>
                    }
                  }
                </tr>
              }
            </tbody>
            @if (linhasDeHapax().length > 0) {
              <tbody class="hapax-legomena" [attr.data-rotulo]="linhasDeHapax().length === 1 ? 'hapax legomenon' : 'hapax legomena'">
                @for (linha of linhasDeHapax(); track linha.codigo) {
                  <tr class="hapax-legomenon">
                    <th scope="row">{{ linha.codigo }}</th>
                    <td class="descricao">{{ linha.descricao }}</td>
                    @for (celula of linha.celulas; track $index) {
                      <td class="com-caixa">
                        @if (celula) {
                          <mat-checkbox [checked]="celula.incluido" (change)="inclui(celula.ano, linha.codigo, $event.checked)"
                            [aria-label]="'Incluir ' + linha.codigo + ' na predição de ' + celula.ano"/>
                          {{ celula.valor }}
                          @if (celula.pagamentos) {
                            <span class="pagamentos-da-verba">{{ celula.pagamentos }}</span>
                          }
                        }
                      </td>
                    }
                  </tr>
                }
              </tbody>
            }
          </table>
        </div>
        @for (ano of hapaxDaFormula(); track ano.ano) {
          <p class="hapax">Hapax de {{ ano.ano }} só nesta fórmula, ausentes dos anos que ela explica: {{ ano.verbas }}.</p>
        }
        @if (doTreino().length > 0) {
          <p class="neutros">Pares neutros só no treino desta fórmula: {{ doTreino().join("; ") }}.</p>
        }
      } @else {
        <p class="sem-formula">Sem fórmula: não há conta.</p>
      }
    </section>
  `,
  styles: [`
    :host {
      display: block;
      margin-top: 16px;
      padding: 16px 20px;
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: 12px;
    }

    /* o texto fora da tabela quebra na largura da janela, não na da tabela */
    section > :not(.tabela) {
      max-width: calc(var(--largura-visivel, 100%) - 42px);
    }

    h2 {
      margin: 0 0 4px;
      font: var(--mat-sys-title-medium);
      font-weight: 700;
    }

    /* com muitas soluções, a fileira rola na horizontal e para sempre no começo de um cartão */
    .solucoes {
      display: flex;
      gap: 10px;
      margin: 8px 0 12px;
      padding-bottom: 4px;
      overflow-x: auto;
      scroll-snap-type: x mandatory;
    }

    .solucao {
      display: grid;
      grid-template-columns: 1fr auto;
      gap: 4px 12px;
      box-sizing: border-box;
      flex: 0 0 calc(50% - 5px);
      padding: 10px 14px;
      border: 1px solid var(--color-border);
      border-radius: 10px;
      background: var(--color-surface);
      color: var(--color-text);
      font: inherit;
      text-align: left;
      cursor: pointer;
      scroll-snap-align: start;

      &:focus-visible {
        outline: 2px solid var(--mat-sys-primary);
        outline-offset: 2px;
      }

      /* o cartão escolhido já tem a borda forte: o anel do foco por fora dela fazia duas linhas */
      &[aria-checked="true"]:focus-visible {
        outline: none;
      }

      &[aria-checked="true"] {
        border: 2px solid var(--mat-sys-primary);
        padding: 9px 13px;
        background: var(--mat-sys-primary-container);
      }

      /* a fórmula comprida para na 4ª linha, com reticências; a conta embaixo lista todas as verbas */
      .escrita {
        display: -webkit-box;
        overflow: hidden;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 4;
        line-clamp: 4;
        font-family: monospace;
      }

      /* à direita, longe da fórmula: o número da solução não se mistura com as verbas */
      .posicao {
        font: var(--mat-sys-label-medium);
        color: var(--color-text-secondary);
        white-space: nowrap;
      }

      .resumo {
        grid-column: 1 / -1;
        font: var(--mat-sys-body-small);
        color: var(--color-text-secondary);
      }
    }

    .formula {
      margin: 0 0 4px;
      font-family: monospace;
    }

    .neutros,
    .hapax {
      margin: 12px 0 0;
      color: var(--color-text-secondary);
    }

    .sem-formula {
      margin: 0;
      color: var(--color-text-muted);
    }

    /*
     * As larguras das colunas são as da matriz: os anos das duas tabelas ficam alinhados, e as duas rolam juntas para
     * os lados. A tabela vai de borda a borda do cartão, como a matriz.
     */
    table {
      table-layout: fixed;
      width: calc(var(--coluna-verba, 112px) + var(--coluna-meio, 240px) + var(--coluna-solucao, 180px)
        + var(--anos) * var(--coluna-ano, 150px));
      min-width: calc(100% + 40px);
      margin: 0 -20px;
      border-collapse: collapse;
      font-variant-numeric: tabular-nums;
    }

    th,
    td {
      box-sizing: border-box;
    }

    .verba {
      width: var(--coluna-verba, 112px);
    }

    .meio {
      width: calc(var(--coluna-meio, 240px) + var(--coluna-solucao, 180px));
    }

    /* a verba e a descrição ficam paradas à esquerda quando a tela rola para os lados */
    tr > :first-child,
    tr > :nth-child(2) {
      position: sticky;
      z-index: 1;
      background: var(--color-surface);
    }

    tr > :first-child {
      left: 0;
    }

    tr > :nth-child(2) {
      left: var(--coluna-verba, 112px);
      box-shadow: inset -1px 0 var(--color-border);
    }

    thead > tr > * {
      border-top: none;
      background: var(--color-surface-header);
    }

    th,
    td {
      padding: 6px 12px;
      border-top: 1px solid var(--color-border);
      text-align: right;
      white-space: nowrap;
    }

    thead th {
      border-top: none;
      background: var(--color-surface-header);
      color: var(--color-text-secondary);
      font: var(--mat-sys-label-large);
    }

    th:first-child,
    .descricao {
      text-align: left;
    }

    .descricao {
      color: var(--color-text-secondary);
      white-space: normal;
    }

    .pagamentos-da-verba {
      display: block;
      color: var(--color-text-secondary);
      font: var(--mat-sys-label-small);
      white-space: normal;
    }

    /* as cores da matriz: explica, fora da curva, previsto */
    .soma {
      .explica {
        background: #e8f5e9;
        color: #26703a;
      }

      .fora-da-curva {
        background: #fef5d4;
        color: #7a5b00;
      }

      .predizer {
        background: #fdf0e8;
        color: #a33e00;
      }
    }

    .oculto {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }

    .pagamentos {
      display: block;
      max-width: 16ch;
      margin-left: auto;
      font: var(--mat-sys-label-small);
      white-space: normal;
    }

    /* a moldura dos hapax, no roxo escuro do fundo: tbody não aceita borda arredondada, então a borda e o rótulo flutuam por cima */
    tbody.hapax-legomena {
      position: relative;

      &::after {
        content: "";
        position: absolute;
        inset: 0;
        z-index: 3;
        border: 2px solid #5e3c99;
        border-radius: 6px;
        pointer-events: none;
      }

      &::before {
        content: attr(data-rotulo);
        position: absolute;
        bottom: 0;
        left: 12px;
        z-index: 4;
        transform: translateY(50%);
        padding: 0 6px;
        background: var(--mat-sys-surface);
        color: #5e3c99;
        font: var(--mat-sys-label-small);
        pointer-events: none;
      }
    }

    /* os hapax ficam fora da fórmula: o fundo os separa das verbas aprendidas */
    tr.hapax-legomenon {
      th,
      td {
        background: #f3eefb;
      }

      /* a caixa fica sempre no canto de cima à esquerda: o valor, alinhado à direita, não a empurra */
      /* a guarda: o texto, mesmo quebrado em várias linhas, nunca passa por baixo da caixa */
      .com-caixa {
        position: relative;
        padding-left: 44px;
      }

      mat-checkbox {
        position: absolute;
        top: 0;
        left: 0;
      }
    }

    .diferenca td {
      font: var(--mat-sys-label-medium);
    }

    tbody th {
      font-family: monospace;
      font-weight: normal;
    }

    .soma,
    .informe {
      font-weight: 700;

      th {
        font-family: inherit;
        font-weight: 700;
      }
    }

    .soma,
    .soma > * {
      background: var(--color-surface-header);
    }
  `],
})
export class Conta {
  readonly campo = input.required<CampoPredito>();
  /** O índice da solução escolhida: o usuário troca pelos cartões. */
  readonly escolhida = model.required<number>();
  /** Os grupos neutros de todos os anos em Explicar. */
  readonly neutros = input.required<readonly (readonly string[])[]>();
  /** Os pagamentos dos anos usados, e em quais cada verba aparece. */
  readonly comprovantes = input<Comprovantes>({ pagamentos: new Map(), porCodigo: new Map() });
  /** As somas dos anos do aprendizado: os hapax saem delas. */
  readonly somas = input<readonly SomasDoAno[]>([]);
  /** A descrição de cada código de rubrica: a conta mostra ao lado do código. */
  readonly descricoes = input<ReadonlyMap<string, string>>(new Map());
  /** Os hapax que o usuário somou à predição deste campo; a solução que chega já vem com eles. */
  readonly somados = model<readonly Somado[]>([]);

  protected readonly nome = computed(() => CAMPOS[this.campo().campo]);
  protected readonly anos = computed(() => this.campo().anos);
  /**
   * Os anos das colunas da conta, os mesmos da matriz, para os anos ficarem alinhados. O ano ignorado fica com a coluna
   * vazia. Sem a matriz, os anos do campo.
   */
  readonly colunas = input<readonly number[] | undefined>(undefined);
  private readonly porColuna = computed(() =>
    (this.colunas() ?? this.anos().map(a => a.ano)).map(ano => ({ ano, doCampo: this.anos().find(a => a.ano === ano) })));
  /**
   * Cada ano e o papel dele na solução escolhida: explicado, fora da curva, predito ou ausente do informe. O papel vai
   * na soma, onde o usuário confere a fórmula; o cabeçalho fica com o ano e os pagamentos.
   */
  protected readonly cabecalho = computed(() => {
    const fora = this.solucao()?.foraDaCurva ?? [];
    const codigos = this.solucao()?.formula.codigos ?? [];
    return this.porColuna().map(({ ano, doCampo }) => {
      if (doCampo === undefined) return { ano, papel: "ignorado", classe: "ignorado", pagamentos: "" };
      const { papel, informe } = doCampo;
      // só os pagamentos com alguma verba da fórmula: os demais não entram na conta
      const quantos = contaTipos(quantosPorTipo(this.comprovantes(), codigos, ano)) || "nenhum pagamento";
      if (papel === "predizer") return { ano, papel: "predizer", classe: "predizer", pagamentos: quantos };
      if (informe === undefined) return { ano, papel: "ausente", classe: "ausente", pagamentos: quantos };
      if (fora.includes(ano)) return { ano, papel: "fora da curva", classe: "fora-da-curva", pagamentos: quantos };
      return { ano, papel: "explica", classe: "explica", pagamentos: quantos };
    });
  });
  /** Cada solução do campo: a fórmula escrita e quanto ela erra. */
  protected readonly solucoes = computed(() => this.campo().solucoes.map(solucao => ({
    formula: escreve(solucao.formula),
    resumo: erra(solucao) ?? "explica todos os anos em Explicar",
  })));
  private readonly solucao = computed(() => this.campo().solucoes[this.escolhida()]);
  protected readonly formula = computed(() => {
    const solucao = this.solucao();
    return solucao === undefined ? undefined : escreve(solucao.formula);
  });
  /** Os pares que se anulam só nos anos do treino da solução escolhida, não em todos os anos em Explicar. */
  protected readonly doTreino = computed(() => {
    const chave = (grupo: readonly string[]) => [...grupo].sort().join(" + ");
    const deTodos = new Set(this.neutros().map(chave));
    return (this.solucao()?.neutros ?? []).map(chave).filter(grupo => !deTodos.has(grupo));
  });
  /**
   * Os hapax de cada ano a predizer que só a solução escolhida tem: verbas que aparecem em algum ano em Explicar, mas
   * em nenhum ano que a fórmula explica. Os hapax de todas as fórmulas ficam nas observações.
   */
  protected readonly hapaxDaFormula = computed(() => {
    const solucao = this.solucao();
    if (solucao === undefined) return [];
    const anos = this.anos();
    const predizer = anos.filter(a => a.papel === "predizer").map(a => a.ano);
    const explicar = anos.filter(a => a.papel === "explicar");
    const explicados = explicar.filter(a => a.informe !== undefined && !solucao.foraDaCurva.includes(a.ano)).map(a => a.ano);
    const deTodas = hapax(this.somas(), predizer, explicar.map(a => a.ano));
    const descricoes = this.descricoes();
    return [...hapax(this.somas(), predizer, explicados)].flatMap(([ano, verbas]) => {
      const globais = new Set(deTodas.get(ano)?.map(h => h.codigo));
      const so = verbas.filter(h => !globais.has(h.codigo));
      if (so.length === 0) return [];
      const escreve = (h: Hapax) => [h.codigo, descricoes.get(h.codigo)].filter(t => t !== undefined).join(" ");
      const onde = (h: Hapax) => {
        const pagamentos = ondeAparece(this.comprovantes(), h.codigo, ano);
        return pagamentos === "" ? "" : ` (em ${pagamentos})`;
      };
      return [{ ano, verbas: so.map(h => `${escreve(h)}: ${reais(h.valor)}${onde(h)}`).join("; ") }];
    });
  });
  /**
   * Os hapax dos anos a predizer, no fim da conta: as verbas ausentes de todo ano que a fórmula explica. Cada ano a
   * predizer tem os seus; o usuário decide, ano a ano, se o hapax entra na predição.
   */
  protected readonly linhasDeHapax = computed(() => {
    const solucao = this.solucao();
    if (solucao === undefined) return [];
    const anos = this.anos();
    const predizer = anos.filter(a => a.papel === "predizer").map(a => a.ano);
    const explicados = anos
      .filter(a => a.papel === "explicar" && a.informe !== undefined && !solucao.foraDaCurva.includes(a.ano))
      .map(a => a.ano);
    const porAno = hapax(this.somas(), predizer, explicados);
    const codigos = [...new Set([...porAno.values()].flatMap(verbas => verbas.map(h => h.codigo)))].sort();
    const descricoes = this.descricoes();
    return codigos.map(codigo => ({
      codigo,
      descricao: descricoes.get(codigo) ?? "",
      celulas: this.porColuna().map(({ ano }) => {
        const doAno = porAno.get(ano)?.find(h => h.codigo === codigo);
        if (doAno === undefined) return undefined;
        return {
          ano,
          valor: reais(solucao.formula.sinal * doAno.valor),
          pagamentos: contaTipos(quantosPorTipo(this.comprovantes(), [codigo], ano)),
          incluido: this.somados().some(s => s.ano === ano && s.codigo === codigo),
        };
      }),
    }));
  });

  /** O usuário inclui o hapax na predição do ano, ou o tira. */
  protected inclui(ano: number, codigo: string, incluido: boolean): void {
    this.somados.update(somados => incluido
      ? [...somados, { ano, codigo }]
      : somados.filter(s => s.ano !== ano || s.codigo !== codigo));
  }

  /** O clique escolhe o cartão; o clique que termina uma seleção de texto só seleciona. */
  protected clica(indice: number): void {
    if (window.getSelection()?.isCollapsed === false) return;
    this.escolhida.set(indice);
  }

  protected readonly linhas = computed((): readonly Linha[] => {
    const solucao = this.solucao();
    if (solucao === undefined) return [];
    const valor = (porAno: ReadonlyMap<number, bigint>, ano: number) => {
      const v = porAno.get(ano);
      return v === undefined ? "—" : reais(v);
    };
    const colunas = this.porColuna();
    // a coluna do ano ignorado fica vazia em toda linha
    const porAno = (texto: (ano: CampoNoAno) => string) => colunas.map(c => c.doCampo === undefined ? "" : texto(c.doCampo));
    const descricoes = this.descricoes();
    return [
      ...[...solucao.parcelas].map(([codigo, parcelas]) => ({
        nome: codigo,
        descricao: descricoes.get(codigo) ?? "",
        pagamentos: porAno(({ ano }) => contaTipos(quantosPorTipo(this.comprovantes(), [codigo], ano))),
        classe: "verba",
        // em branco no ano calculado sem a verba: o zero fica para a verba que soma zero de verdade
        valores: porAno(({ ano }) => solucao.calculado.has(ano) && !parcelas.has(ano) ? "" : valor(parcelas, ano)),
      })),
      { nome: "Soma", descricao: "", classe: "soma", valores: porAno(({ ano }) => valor(solucao.calculado, ano)) },
      {
        nome: "Informe",
        descricao: "",
        classe: "informe",
        valores: porAno(({ informe }) => informe === undefined ? "—" : reais(informe)),
      },
      {
        nome: "Diferença",
        descricao: "",
        classe: "diferenca",
        valores: porAno(({ ano, papel, informe }) => {
          const calculado = solucao.calculado.get(ano);
          if (papel === "predizer" || informe === undefined || calculado === undefined) return "";
          return calculado === informe ? "bate" : diferenca(calculado, informe) ?? "";
        }),
      },
    ];
  });
}
