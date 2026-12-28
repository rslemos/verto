import { CdkScrollable } from "@angular/cdk/scrolling";
import { Component } from "@angular/core";
import { computed } from "@angular/core";
import { inject } from "@angular/core";
import { signal } from "@angular/core";
import type { CampoDoInforme } from "../informe-rendimentos-irpf/campo";
import { CAMPOS } from "../informe-rendimentos-irpf/campo";
import { Acervo } from "./acervo";
import type { AnoDoAcervo } from "./acervo";
import type { Comprovantes } from "./acervo";
import type { PagamentosPorTipo } from "./acervo";
import type { RubricasDoAno } from "./acervo";
import { aviso } from "./aviso";
import { identidade } from "./aviso";
import type { Visto } from "./aviso";
import { Conta } from "./conta";
import { Entrada } from "./entrada";
import { papeisDoAno } from "./entrada";
import { papelInicial } from "./entrada";
import { ondeAparece } from "./comprovantes";
import { hapax } from "./hapax";
import { Matriz } from "./matriz";
import type { Papel } from "./predicao";
import { TODOS_OS_CAMPOS } from "./predicao";
import type { Andamento } from "./preditor";
import { Preditor } from "./preditor";
import { reais } from "./reais";
import { somaHapax } from "./somados";
import type { Somado } from "./somados";
import type { SomasDoAno } from "./somas";

/**
 * O caso de uso da predição do informe de rendimentos: a entrada e, depois do aprendizado, a matriz e as observações.
 */
const ANOS_NA_ENTRADA = 5;

@Component({
  imports: [Conta, Entrada, Matriz],
  // a tela rola aqui dentro, não na janela: o seletor de papel aberto acompanha a rolagem
  hostDirectives: [CdkScrollable],
  selector: "app-predicao-informe",
  template: `
    @if (andamento(); as andamento) {
      <div class="resultado">
        <header>
          <h1>Predição do informe de rendimentos</h1>
          <button type="button" class="voltar" (click)="volta()">Voltar à escolha dos anos</button>
        </header>
        @if (semTreino()) {
          <p class="sem-treino" role="status">Nenhum ano em Explicar: sem ano para aprender, nenhum campo tem fórmula.
            Escolha Explicar em algum ano com informe.</p>
        }
        @if (escondidos() > 0) {
          <p class="anteriores">
            <button type="button" class="voltar" (click)="revela()">
              {{ escondidos() === 1 ? "Mostrar o ano anterior" : "Mostrar os " + escondidos() + " anos anteriores" }}
            </button>
          </p>
        }
        <app-matriz-predicao [anos]="anosDaMatriz()" [campos]="campos()" [pendentes]="pendentes()"
          [tempos]="andamento.tempos()" [avisos]="avisos()" [escolhas]="escolhas()"
          [(aberto)]="aberto" (papel)="trocaPapel($event)"/>
        @if (contaAberta(); as conta) {
          <app-conta-do-campo [campo]="conta.campo" [escolhida]="conta.escolhida"
            (escolhidaChange)="escolhe(conta.campo.campo, $event)" [neutros]="andamento.neutros()" [comprovantes]="comprovantes()"
            [descricoes]="descricoes()" [somas]="aprendido()?.somas ?? []"
            [colunas]="colunas()" [somados]="somados().get(conta.campo.campo) ?? []"
            (somadosChange)="soma(conta.campo.campo, $event)"/>
        }
        <section class="observacoes" aria-labelledby="titulo-observacoes">
          <h2 id="titulo-observacoes">Observações</h2>
          @for (campo of foraDaCurva(); track campo.nome) {
            <p>{{ campo.nome }}: a fórmula explica {{ campo.explicados }}; não explica {{ campo.fora }}.</p>
          }
          @if (andamento.neutros().length === 0) {
            <p>Nenhum grupo neutro.</p>
          } @else {
            <p>Grupos neutros: pares de verbas opostas em todos os anos em Explicar. Nenhuma fórmula leva um par inteiro.</p>
            <ul class="neutros" aria-label="Grupos neutros">
              @for (grupo of andamento.neutros(); track $index) {
                <li>{{ escreve(grupo) }}</li>
              }
            </ul>
          }
          @if (hapaxDosAnos().length === 0) {
            <p>Nenhum hapax nos anos a predizer.</p>
          } @else {
            <p>Hapax: verbas de um ano a predizer que nenhum ano em Explicar tem. Nenhuma fórmula sabe o que fazer com elas.</p>
            @for (ano of hapaxDosAnos(); track ano.ano) {
              <p>Hapax de {{ ano.ano }}:</p>
              <ul [attr.aria-label]="'Hapax de ' + ano.ano">
                @for (verba of ano.verbas; track verba.codigo) {
                  <li>
                    <span class="codigo">{{ verba.codigo }}</span> {{ verba.descricao }}: {{ verba.valor }}
                    <span class="onde">em {{ verba.onde }}</span>
                  </li>
                }
              </ul>
            }
          }
        </section>
      </div>
    } @else if (anos(); as anos) {
      <app-entrada-predicao [anos]="anos" [pagamentos]="pagamentosDoAcervo()"
        [rubricas]="rubricasDoAcervo()" [(papeis)]="papeis" [(mostrados)]="mostradosNaEntrada" (aprende)="entra()"/>
    }
  `,
  styles: [`
    /*
     * A tela rola nas duas direções. A matriz e a conta rolam juntas para os lados, com as mesmas larguras de coluna:
     * os anos de uma ficam embaixo dos anos da outra. As três primeiras colunas: a verba da conta, o meio (o resto do
     * nome do campo na matriz, a descrição na conta) e a solução da matriz (o resto da descrição na conta).
     */
    :host {
      display: block;
      height: 100%;
      overflow: auto;
      container-type: inline-size;
      background: var(--color-bg);
      --coluna-verba: 112px;
      --coluna-meio: 240px;
      --coluna-solucao: 180px;
      --coluna-ano: 150px;
      /* o texto fora das tabelas quebra na largura da janela, não na das tabelas */
      --largura-visivel: calc(100cqw - 64px);
    }

    .resultado {
      box-sizing: border-box;
      width: max-content;
      min-width: 100%;
      padding: 32px;

      > :not(app-matriz-predicao, app-conta-do-campo) {
        max-width: var(--largura-visivel);
      }
      color: var(--color-text);
    }

    header {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      margin-bottom: 20px;
    }

    h1 {
      margin: 0;
      font: var(--mat-sys-headline-small);
      font-weight: 700;
    }

    .anteriores {
      margin: 0 0 8px;
      text-align: right;
      font: var(--mat-sys-body-small);
    }

    .sem-treino {
      margin: 0 0 16px;
      padding: 12px 16px;
      border-radius: 8px;
      background: #fef5d4;
      color: #7a5b00;
    }

    .observacoes {
      margin-top: 24px;

      h2 {
        margin: 0 0 8px;
        font: var(--mat-sys-title-medium);
      }

      p {
        margin: 0 0 8px;
      }

      .neutros li,
      .codigo {
        font-family: monospace;
      }

      .onde {
        display: block;
        font: var(--mat-sys-body-small);
        color: var(--color-text-secondary);
      }
    }

    .voltar {
      padding: 0;
      border: none;
      background: none;
      color: var(--mat-sys-primary);
      font: inherit;
      text-decoration: underline;
      cursor: pointer;
    }
  `],
})
export class PredicaoInforme {
  private readonly acervo = inject(Acervo);
  private readonly preditor = inject(Preditor);
  protected readonly anos = signal<readonly AnoDoAcervo[] | undefined>(undefined);
  protected readonly papeis = signal<ReadonlyMap<number, Papel>>(new Map());
  /** A matriz e as observações, desde o pedido de aprendizado; antes dele, a entrada. */
  protected readonly andamento = signal<Andamento | undefined>(undefined);
  /** Quantos pagamentos de cada tipo cada ano do acervo tem: a entrada mostra. */
  protected readonly pagamentosDoAcervo = signal<PagamentosPorTipo>(new Map());
  /** As somas e os papéis do último aprendizado. */
  protected readonly aprendido = signal<{ somas: readonly SomasDoAno[]; papeis: ReadonlyMap<number, Papel> } | undefined>(undefined);
  /** Os hapax de cada ano a predizer, contra todos os anos em Explicar: valem para qualquer fórmula. */
  protected readonly hapaxDosAnos = computed(() => {
    const aprendido = this.aprendido();
    if (aprendido === undefined) return [];
    const anos = (papel: Papel) => [...aprendido.papeis].filter(([, p]) => p === papel).map(([ano]) => ano);
    const descricoes = this.descricoes();
    const comprovantes = this.comprovantes();
    return [...hapax(aprendido.somas, anos("predizer"), anos("explicar"))].map(([ano, verbas]) => ({
      ano,
      verbas: verbas.map(({ codigo, valor }) => ({
        codigo,
        descricao: descricoes.get(codigo) ?? "",
        valor: reais(valor),
        onde: ondeAparece(comprovantes, codigo, ano),
      })),
    }));
  });
  /** A descrição de cada código de rubrica do acervo. */
  protected readonly descricoes = signal<ReadonlyMap<string, string>>(new Map());
  /** As rubricas de cada ano do acervo: a entrada mostra. */
  protected readonly rubricasDoAcervo = signal<ReadonlyMap<number, RubricasDoAno>>(new Map());
  /** Os pagamentos dos anos do último aprendizado, e em quais cada verba aparece. */
  protected readonly comprovantes = signal<Comprovantes>({ pagamentos: new Map(), porCodigo: new Map() });
  /**
   * A solução escolhida pelo usuário em cada campo, pela identidade: vale de um aprendizado para o outro, enquanto a
   * solução existir.
   */
  private readonly escolhidas = signal<ReadonlyMap<CampoDoInforme, string>>(new Map());
  /** O que o usuário via em cada campo antes do aprendizado atual: a base dos avisos. */
  private readonly vistos = signal<ReadonlyMap<CampoDoInforme, Visto>>(new Map());
  /** A solução escolhida em cada campo já aprendido, pelo índice. Sem escolha, ou com a escolha sumida, a melhor. */
  protected readonly escolhas = computed(() => new Map((this.andamento()?.campos() ?? []).flatMap(campo => {
    const escolhida = this.escolhidas().get(campo.campo);
    const indice = campo.solucoes.findIndex(s => identidade(s.formula) === escolhida);
    return indice < 0 ? [] : [[campo.campo, indice] as const];
  })));
  protected readonly avisos = computed(() => new Map((this.andamento()?.campos() ?? []).flatMap(campo => {
    const a = aviso(campo, this.vistos().get(campo.campo));
    return a === undefined ? [] : [[campo.campo, a] as const];
  })));
  /** Os hapax que o usuário somou à predição de cada campo: valem até sair da tela, como o resto. */
  protected readonly somados = signal<ReadonlyMap<CampoDoInforme, readonly Somado[]>>(new Map());
  /** Os campos aprendidos, com os hapax que o usuário somou. */
  protected readonly campos = computed(() => (this.andamento()?.campos() ?? [])
    .map(campo => somaHapax(campo, this.somados().get(campo.campo) ?? [], this.aprendido()?.somas ?? [])));
  /** O campo com a conta aberta: segue aberto de um aprendizado para o outro. */
  protected readonly aberto = signal<CampoDoInforme | undefined>(undefined);
  protected readonly contaAberta = computed(() => {
    const aberto = this.aberto();
    const campo = this.campos().find(c => c.campo === aberto);
    return campo === undefined ? undefined : { campo, escolhida: this.escolhas().get(campo.campo) ?? 0 };
  });
  /** Os campos cuja melhor solução tem anos fora da curva: os anos que a fórmula explica e os que não explica. */
  /** Sem ano em Explicar, nada a aprender: a matriz avisa, mas segue aberta para o usuário escolher. */
  protected readonly semTreino = computed(() => ![...this.papeis().values()].includes("explicar"));
  /**
   * Quantos anos, dos mais recentes, a matriz mostra. O ano mostrado não sai da matriz, nem em Ignorar: os anos
   * mostrados e o papel de cada ano são estados separados.
   */
  private readonly mostrados = signal(0);
  /** Quantos anos a entrada mostra: na volta da matriz, também os que a matriz revelou. */
  protected readonly mostradosNaEntrada = signal(ANOS_NA_ENTRADA);
  /** Cada ano mostrado na matriz, com o papel escolhido. */
  protected readonly anosDaMatriz = computed(() => (this.anos() ?? []).slice(0, this.mostrados()).map(ano => ({
    ano: ano.ano,
    papel: this.papeis().get(ano.ano) ?? "ignorar",
    opcoes: papeisDoAno(ano),
  })));
  /** Os anos da matriz: a conta abaixo tem as mesmas colunas. */
  protected readonly colunas = computed(() => this.anosDaMatriz().map(a => a.ano));
  /** Quantos anos antigos ainda estão escondidos, até 5: o link revela esses. */
  protected readonly escondidos = computed(() => Math.min(5, (this.anos()?.length ?? 0) - this.mostrados()));
  /** Os campos ainda em aprendizado. */
  protected readonly pendentes = computed(() => {
    const aprendidos = new Set(this.andamento()?.campos().map(c => c.campo));
    return TODOS_OS_CAMPOS.filter(campo => !aprendidos.has(campo));
  });
  protected readonly foraDaCurva = computed(() => (this.andamento()?.campos() ?? []).flatMap(campo => {
    const fora = campo.solucoes[0]?.foraDaCurva ?? [];
    if (fora.length === 0) return [];
    return [{
      nome: CAMPOS[campo.campo],
      explicados: campo.anos
        .filter(ano => ano.papel === "explicar" && !fora.includes(ano.ano))
        .map(ano => ano.ano)
        .join(", "),
      fora: fora.join(", "),
    }];
  }));

  constructor() {
    void this.carrega();
  }

  private async carrega(): Promise<void> {
    const anos = await this.acervo.anos();
    const [pagamentos, rubricas, descricoes] = await Promise.all([
      this.acervo.pagamentos(anos.map(a => a.ano)), this.acervo.rubricas(), this.acervo.descricoes(),
    ]);
    this.pagamentosDoAcervo.set(pagamentos);
    this.descricoes.set(descricoes);
    this.rubricasDoAcervo.set(rubricas);
    // a entrada abre com os 5 anos mais recentes; os mais antigos ficam escondidos, em Ignorar
    this.papeis.set(new Map(anos.map((ano, i) => [ano.ano, i < ANOS_NA_ENTRADA ? papelInicial(ano) : "ignorar"])));
    this.anos.set(anos);
  }

  /**
   * Da entrada para a matriz. A matriz mostra os anos até o ano usado mais antigo, com os ignorados do meio: as colunas
   * ignoradas no fim só ocupariam espaço. O usuário revela os mais antigos de 5 em 5.
   */
  protected entra(): void {
    const papeis = this.papeis();
    const usado = (ano: AnoDoAcervo) => (papeis.get(ano.ano) ?? "ignorar") !== "ignorar";
    this.mostrados.set((this.anos() ?? []).reduce((fim, ano, i) => usado(ano) ? i + 1 : fim, 0));
    void this.aprende();
  }

  protected async aprende(): Promise<void> {
    this.guardaOVisto();
    this.andamento()?.para();
    const papeis = this.papeis();
    const anos = (this.anos() ?? []).map(a => a.ano).filter(ano => (papeis.get(ano) ?? "ignorar") !== "ignorar");
    const [somas, comprovantes] = await Promise.all([
      this.acervo.somas(anos), this.acervo.comprovantes(anos),
    ]);
    // o usuário trocou outro papel enquanto as somas vinham: o aprendizado pedido depois vale
    if (this.papeis() !== papeis) return;
    this.aprendido.set({ somas, papeis });
    this.comprovantes.set(comprovantes);
    this.andamento.set(this.preditor.prediz(somas, papeis));
  }

  /** O que o usuário vê em cada campo aprendido; o campo que não chegou guarda o que o usuário viu antes. */
  private guardaOVisto(): void {
    const escolhas = this.escolhas();
    const vistos = new Map(this.vistos());
    for (const { campo, solucoes } of this.andamento()?.campos() ?? []) {
      const melhor = solucoes[0];
      const indice = escolhas.get(campo);
      const escolhida = indice === undefined ? undefined : solucoes[indice];
      vistos.set(campo, {
        melhor: melhor && identidade(melhor.formula),
        escolhida: escolhida && identidade(escolhida.formula),
      });
    }
    this.vistos.set(vistos);
  }

  /** O usuário somou um hapax à predição do campo, ou tirou. */
  protected soma(campo: CampoDoInforme, somados: readonly Somado[]): void {
    this.somados.update(todos => new Map(todos).set(campo, somados));
  }

  /** O usuário escolheu outra solução num campo: a escolha vale pela identidade, e o aviso do campo sai. */
  protected escolhe(campo: CampoDoInforme, indice: number): void {
    const solucao = this.andamento()?.campos().find(c => c.campo === campo)?.solucoes[indice];
    if (solucao === undefined) return;
    this.escolhidas.update(escolhidas => new Map(escolhidas).set(campo, identidade(solucao.formula)));
    this.vistos.update(vistos => {
      const sem = new Map(vistos);
      sem.delete(campo);
      return sem;
    });
  }

  /**
   * O usuário revela os anos mais antigos. Cada ano revelado copia o papel do ano mostrado mais antigo, se aceita
   * esse papel; senão, fica no papel que tinha. Com algum papel trocado, aprende de novo.
   */
  protected revela(): void {
    const anos = this.anos() ?? [];
    const mostrados = this.mostrados();
    const ultimo = anos[mostrados - 1];
    const papel = ultimo === undefined ? undefined : this.papeis().get(ultimo.ano);
    const revelados = anos.slice(mostrados, mostrados + this.escondidos());
    const copiam = revelados.filter(ano => papel !== undefined && papeisDoAno(ano).includes(papel));
    this.mostrados.set(mostrados + revelados.length);
    if (papel === undefined || copiam.length === 0) return;
    this.papeis.update(papeis => new Map([...papeis, ...copiam.map(ano => [ano.ano, papel] as const)]));
    void this.aprende();
  }

  /** O usuário trocou o papel de um ano na matriz: aprende de novo, na hora. */
  protected trocaPapel({ ano, papel }: { readonly ano: number; readonly papel: Papel }): void {
    this.papeis.update(papeis => new Map(papeis).set(ano, papel));
    void this.aprende();
  }

  /** De volta à entrada, com os papéis escolhidos. */
  protected volta(): void {
    this.mostradosNaEntrada.update(n => Math.max(n, this.mostrados()));
    this.guardaOVisto();
    this.andamento()?.para();
    this.andamento.set(undefined);
  }

  protected escreve(grupo: readonly string[]): string {
    return [...grupo].sort().join(" + ");
  }
}
