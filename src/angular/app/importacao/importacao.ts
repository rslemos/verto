import { Component } from "@angular/core";
import { computed } from "@angular/core";
import { effect } from "@angular/core";
import { inject } from "@angular/core";
import { viewChild } from "@angular/core";
import { signal } from "@angular/core";
import type { WritableSignal } from "@angular/core";
import { Title } from "@angular/platform-browser";
import { ActivatedRoute } from "@angular/router";
import { MatButton } from "@angular/material/button";
import { MatCard } from "@angular/material/card";
import { MatCardActions } from "@angular/material/card";
import { MatCardContent } from "@angular/material/card";
import { MatCardHeader } from "@angular/material/card";
import { MatCardTitle } from "@angular/material/card";
import { Confirmation } from "../confirmation/confirmation";
import type { PosicaoNoLote } from "../confirmation/confirmation";
import { Database } from "../database";
import { ApresentaFicha } from "../estencil/apresenta-ficha";
import { procuraImportado } from "../estencil/arquivo";
import { DocumentoAberto } from "../estencil/documento";
import { ESTENCEIS } from "../estencil/estenceis";
import type { Final } from "../estencil/estencil";
import type { Ficha } from "../estencil/ficha";
import { Sessao } from "../estencil/ficha";
import { EstencilOfuscadora } from "../estencil/ofuscadora/ofuscadora";
import { Pipeline } from "../estencil/pipeline";
import { EstencilZero } from "../estencil/zero/zero";
import { Arrasto } from "../util/arrasto";
import { Janelas } from "../util/janelas";
import { Veu } from "../veu/veu";
import { Entrega } from "./entrega";

/**
 * Os arquivos recebidos juntos. Todos passam pelo mesmo pipeline, um por vez, na ordem em que chegaram, e depois
 * pelo final escolhido.
 */
interface Lote {
  readonly pipeline: Pipeline;
  /** O final escolhido pelo usuário: vale para o arquivo da tela e para os seguintes. */
  final: Final;
  /** A sessão de cada final, que dura o lote, como as dos estênceis no pipeline. */
  readonly sessoes: ReadonlyMap<Final, Sessao>;
  /** Os arquivos soltos na janela durante o lote entram no fim da fila. */
  readonly arquivos: WritableSignal<readonly File[]>;
  /** Os estênceis no automático: os arquivos deles são salvos sem tela. */
  readonly automaticos: Set<string>;
  /** O usuário pediu pular todos os arquivos já importados: eles são pulados sem tela. */
  pulaDuplicados: boolean;
  /** O usuário parou o lote enquanto o automático salvava: o lote termina depois do arquivo que estava salvando. */
  parado: boolean;
  /** O destino de cada arquivo que já passou, na ordem do lote. */
  readonly passagens: Passagem[];
}

/** O que aconteceu com um arquivo do lote. */
interface Passagem {
  readonly nome: string;
  readonly destino:
    /** `como`: como o final do arquivo chama o arquivo salvo, como "importado" ou "ofuscado". */
    | { readonly tipo: "salvo"; readonly como: string }
    | { readonly tipo: "duplicado"; readonly mensagem: string }
    | { readonly tipo: "pulado" }
    | { readonly tipo: "naoLido" };
}

/** O fim do lote de mais de um arquivo. */
interface Resumo {
  readonly passagens: readonly Passagem[];
  /** Os arquivos que ficaram sem passar, quando o usuário parou o lote. */
  readonly interrompidos: readonly string[];
}

type Estado =
  /** Nada na tela: os arquivos ainda chegando, ou a janela fechando. */
  | { readonly etapa: "espera" }
  | { readonly etapa: "resumo"; readonly resumo: Resumo }
  /** O automático salva, sem tela, o arquivo da posição dada no lote. */
  | { readonly etapa: "importando"; readonly lote: Lote; readonly posicao: number }
  | Confirmacao;

interface Confirmacao {
  readonly etapa: "confirmacao";
  readonly lote: Lote;
  /** A posição do arquivo da confirmação no lote. */
  readonly posicao: number;
  readonly documento: DocumentoAberto;
  /** A ficha que saiu do pipeline; `undefined` se nenhum estêncil reconheceu o arquivo. */
  readonly melhor: Ficha | undefined;
  /** A ficha de cada final já escolhido para o arquivo: na volta a um final, o complemento editado continua lá. */
  readonly fichas: Map<Final, Ficha>;
  /** A ficha do final do lote. */
  readonly ficha: Ficha;
  /** Por que o automático parou neste arquivo, quando o estêncil aceitou salvar, mas o salvar falhou. */
  readonly aviso?: string;
}

@Component({
  imports: [
    ApresentaFicha, Arrasto, Confirmation, MatButton, MatCard, MatCardActions, MatCardContent, MatCardHeader,
    MatCardTitle, Veu,
  ],
  selector: "app-importacao",
  templateUrl: "./importacao.html",
  styles: [`
    .importando {
      position: fixed;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 16px;
      font: var(--mat-sys-title-medium);
      color: var(--color-text-secondary);
    }

    // no meio da tela
    .resumo {
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      width: min(640px, 80vw);
      max-height: 80vh;
      box-shadow: var(--mat-sys-level3);
    }

    // a lista longa rola dentro do card: o título e o OK ficam à vista
    mat-card-content {
      overflow-y: auto;
    }

    .contagens {
      margin-top: 0;
      font: var(--mat-sys-body-large);
    }

    ol {
      margin: 0;
      padding: 0;
      list-style: none;
      font: var(--mat-sys-body-medium);
    }

    li {
      display: flex;
      justify-content: space-between;
      gap: 16px;
      padding: 4px 0;
    }

    .destino {
      color: var(--color-text-secondary);
      text-align: right;
      white-space: pre-line;
    }

    .interrompido {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 12px 0;
      color: var(--mat-sys-error);
      font: var(--mat-sys-label-large);
    }

    .interrompido::before,
    .interrompido::after {
      content: "";
      flex: 1;
      border-top: 1px solid currentColor;
    }
  `],
})
export class Importacao {
  private readonly estenceis = inject(ESTENCEIS);
  private readonly zero = new EstencilZero();
  private readonly ofuscadora = new EstencilOfuscadora();
  /** Os finais do menu do selo da confirmação, na ordem do menu. */
  private readonly finais: readonly Final[] = [this.zero, this.ofuscadora];
  protected readonly acoes = this.finais.map(({ acao }) => acao);
  private readonly db = inject(Database);
  private readonly janelas = inject(Janelas);
  protected readonly arrasto = viewChild.required(Arrasto);
  /** O nome de cada estêncil pelo id: a mensagem do arquivo já importado diz como foi importado. */
  private readonly nomes = new Map(
    [...this.estenceis, this.zero, this.ofuscadora].map(({ id, nome }) => [id, nome.singular]),
  );

  protected readonly estado = signal<Estado>({ etapa: "espera" });
  /** A posição do arquivo da confirmação no lote. O lote de um arquivo só não tem posição. */
  protected readonly posicaoNoLote = computed((): PosicaoNoLote | undefined => {
    const estado = this.estado();
    if (estado.etapa !== "confirmacao" || estado.lote.arquivos().length === 1) return undefined;
    return { numero: estado.posicao + 1, total: estado.lote.arquivos().length };
  });
  /** A tela em que um clique já está trabalhando. */
  private ocupada: Estado | undefined;

  constructor() {
    // o título da janela mostra o progresso do lote, na barra de tarefas também
    const titulo = inject(Title);
    effect(() => {
      const estado = this.estado();
      if (estado.etapa !== "confirmacao" && estado.etapa !== "importando") return;
      const total = estado.lote.arquivos().length;
      // o lote de um arquivo só fica com o título da rota
      if (total > 1) titulo.setTitle(`Importação: ${estado.posicao + 1} de ${total}`);
    });
    const nome = inject(ActivatedRoute).snapshot.queryParamMap.get("entrega");
    if (nome === null) throw new Error("a importação abriu sem entrega");
    void this.comeca(inject(Entrega), nome);
  }

  private async comeca(entrega: Entrega, nome: string): Promise<void> {
    await this.recebe(await entrega.recebe(nome));
  }

  private async recebe(arquivos: readonly File[]): Promise<void> {
    // um pipeline e sessões novos a cada lote: as sessões dos estênceis e dos finais começam do zero.
    // Cada lote começa em Importar.
    const lote: Lote = {
      pipeline: new Pipeline(this.estenceis), final: this.zero,
      sessoes: new Map(this.finais.map(final => [final, new Sessao(final)])), arquivos: signal(arquivos),
      automaticos: new Set<string>(), pulaDuplicados: false, parado: false, passagens: [],
    };
    await this.abre(lote, 0);
  }

  /** Com `aosProximos`, o estêncil do arquivo entra no automático. */
  protected async confirma({ lote, posicao, documento, ficha }: Confirmacao, aosProximos: boolean): Promise<void> {
    await this.semRepetir(async () => {
      if (aosProximos) lote.automaticos.add(ficha.estencilId);
      await ficha.salva();
      lote.passagens.push({ nome: documento.nome, destino: { tipo: "salvo", como: lote.final.salvo } });
      await this.abre(lote, posicao + 1);
    });
  }

  /** Com `todosOsDuplicados`, os próximos arquivos já importados são pulados sem tela. */
  protected async cancela(
    { lote, posicao, documento, ficha }: Confirmacao,
    todosOsDuplicados: boolean,
  ): Promise<void> {
    await this.semRepetir(async () => {
      if (todosOsDuplicados) lote.pulaDuplicados = true;
      lote.passagens.push({ nome: documento.nome, destino: destinoDoPulado(ficha) });
      await this.abre(lote, posicao + 1);
    });
  }

  /**
   * Troca o final do lote pelo da ação do menu do selo. O arquivo da tela passa à ficha desse final, aberta
   * na primeira vez, e os arquivos seguintes vão para esse final.
   */
  protected async escolhe(confirmacao: Confirmacao, acao: string | undefined): Promise<void> {
    const final = this.finais.find(final => final.acao === acao);
    if (!final || final === confirmacao.lote.final) return;
    confirmacao.lote.final = final;
    const { documento, melhor, fichas } = confirmacao;
    const ficha = fichas.get(final) ?? await finaliza(confirmacao.lote, documento, melhor);
    fichas.set(final, ficha);
    // o usuário pode ter saído da tela enquanto a ficha abria
    if (this.estado() !== confirmacao) return;
    const { lote, posicao } = confirmacao;
    this.estado.set({ etapa: "confirmacao", lote, posicao, documento, melhor, fichas, ficha });
  }

  /** O lote em andamento; `undefined` antes dos arquivos chegarem e no resumo. */
  protected readonly lote = computed(() => {
    const estado = this.estado();
    return estado.etapa === "confirmacao" || estado.etapa === "importando" ? estado.lote : undefined;
  });

  /** Os arquivos soltos na janela entram no fim da fila do lote. O lote de um arquivo vira lote. */
  protected acrescenta(arquivos: readonly File[]): void {
    this.lote()?.arquivos.update(fila => [...fila, ...arquivos]);
  }

  /** Os arquivos já gravados ficam. O arquivo da tela e os seguintes ficam de fora. */
  protected async para(): Promise<void> {
    const estado = this.estado();
    // o automático termina o arquivo que está salvando, e então encerra o lote
    if (estado.etapa === "importando") estado.lote.parado = true;
    if (estado.etapa === "confirmacao") await this.semRepetir(() => this.encerra(estado.lote, estado.posicao));
  }

  /** As contagens do resumo, como em "12 importados · 3 ofuscados · 1 já importado · 2 pulados". */
  protected readonly contagens = computed(() => {
    const estado = this.estado();
    if (estado.etapa !== "resumo") return "";
    const { passagens } = estado.resumo;
    const conta = (palavra: string, passou: (destino: Passagem["destino"]) => boolean) => {
      const n = passagens.filter(({ destino }) => passou(destino)).length;
      return n === 0 ? [] : [`${n} ${n === 1 ? palavra : `${palavra}s`}`];
    };
    return [
      ...this.finais.flatMap(({ salvo }) => conta(salvo, d => d.tipo === "salvo" && d.como === salvo)),
      ...conta("já importado", d => d.tipo === "duplicado"), ...conta("pulado", d => d.tipo === "pulado"),
      ...conta("não lido", d => d.tipo === "naoLido"),
    ].join(" · ");
  });

  /**
   * O destino do arquivo, como aparece no resumo: com maiúscula, como a mensagem do duplicado, que diz quando ele foi
   * importado.
   */
  protected destino({ destino }: Passagem): string {
    switch (destino.tipo) {
      case "salvo": return destino.como.charAt(0).toUpperCase() + destino.como.slice(1);
      case "duplicado": return destino.mensagem;
      case "pulado": return "Pulado";
      case "naoLido": return "Não lido";
    }
  }

  protected fechaResumo(): void {
    this.janelas.fecha();
  }

  /**
   * Impede que um clique repetido na mesma tela grave o arquivo duas vezes, ou pule um arquivo do lote.
   * A tela do próximo arquivo já aceita cliques, mesmo com o documento anterior ainda fechando.
   */
  private async semRepetir(trabalho: () => Promise<void>): Promise<void> {
    const tela = this.estado();
    if (this.ocupada === tela) return;
    this.ocupada = tela;
    try {
      await trabalho();
    } finally {
      if (this.ocupada === tela) this.ocupada = undefined;
    }
  }

  /**
   * Põe na confirmação o arquivo da posição dada no lote. Depois do último arquivo, encerra o lote.
   * O arquivo de um estêncil no automático é salvo sem tela. Outro impedimento, ou erro ao salvar, tira o estêncil
   * do automático: a tela do arquivo abre, com a mensagem. O arquivo já importado só é pulado sem tela quando o
   * usuário pede pular todos os duplicados.
   */
  private async abre(lote: Lote, posicao: number): Promise<void> {
    const arquivo = lote.arquivos()[posicao];
    // o usuário pode parar o lote enquanto o automático salva
    if (!arquivo || lote.parado) return this.encerra(lote, posicao);
    // a importação abre o documento e o fecha: o documento fica aberto enquanto a confirmação está na tela
    const documento = new DocumentoAberto(arquivo, conteudo => procuraImportado(this.db, conteudo, this.nomes));
    const passa = async (destino: Passagem["destino"]) => {
      await documento[Symbol.asyncDispose]();
      lote.passagens.push({ nome: arquivo.name, destino });
      return this.abre(lote, posicao + 1);
    };
    let melhor: Ficha | undefined;
    let ficha: Ficha;
    try {
      melhor = await lote.pipeline.extrai(documento);
      ficha = await finaliza(lote, documento, melhor);
    } catch {
      // o tratamento do erro de leitura fica para a #22: por ora, o arquivo só fica de fora
      return passa({ tipo: "naoLido" });
    }
    if (lote.parado) {
      await documento[Symbol.asyncDispose]();
      return this.encerra(lote, posicao);
    }
    const pode = ficha.podeSalvar();
    // o duplicado é como um estêncil à parte: o automático do estêncil não o cobre
    const duplicado = pode !== true && pode.motivo === "duplicado";
    if (duplicado && lote.pulaDuplicados) return passa(destinoDoPulado(ficha));
    const automatico = lote.automaticos.has(ficha.estencilId);
    let aviso: string | undefined;
    if (automatico && pode === true) {
      await this.troca({ etapa: "importando", lote, posicao });
      aviso = await salvaOuAvisa(ficha);
      if (aviso === undefined) return passa({ tipo: "salvo", como: lote.final.salvo });
      if (lote.parado) {
        await documento[Symbol.asyncDispose]();
        return this.encerra(lote, posicao);
      }
    }
    // outro impedimento, ou erro ao salvar: o usuário decide na tela, e os próximos do estêncil voltam a ter tela
    if (automatico && !duplicado) lote.automaticos.delete(ficha.estencilId);
    await this.troca({
      etapa: "confirmacao", lote, posicao, documento, melhor, fichas: new Map([[lote.final, ficha]]), ficha,
      ...(aviso !== undefined && { aviso }),
    });
  }

  /**
   * Encerra o lote. Os arquivos a partir da posição dada ficam de fora: há algum quando o usuário parou o lote.
   * A janela do lote de um arquivo só fecha direto, sem resumo.
   */
  private async encerra(lote: Lote, posicao: number): Promise<void> {
    if (lote.arquivos().length === 1) {
      await this.troca({ etapa: "espera" });
      this.janelas.fecha();
      return;
    }
    const interrompidos = lote.arquivos().slice(posicao).map(arquivo => arquivo.name);
    const resumo = { passagens: lote.passagens, interrompidos };
    await this.troca({ etapa: "resumo", resumo });
  }

  /** Passa ao estado novo. O documento da confirmação anterior, se houver, é fechado: o automático fecha o seu. */
  private async troca(novo: Estado): Promise<void> {
    const anterior = this.estado();
    this.estado.set(novo);
    if (anterior.etapa === "confirmacao") await anterior.documento[Symbol.asyncDispose]();
  }
}

/** A ficha do documento no final do lote, aberta na sessão do final. */
function finaliza(lote: Lote, documento: DocumentoAberto, melhor: Ficha | undefined): Promise<Ficha> {
  const sessao = lote.sessoes.get(lote.final);
  if (!sessao) throw new Error(`o lote não tem a sessão do final ${lote.final.id}`);
  return lote.final.finaliza(documento, melhor, sessao);
}

/** Salva a ficha. Devolve `undefined` se salvou; senão, a mensagem do erro, para o usuário. */
async function salvaOuAvisa(ficha: Ficha): Promise<string | undefined> {
  try {
    await ficha.salva();
    return undefined;
  } catch (erro) {
    return `Erro ao salvar: ${erro instanceof Error ? erro.message : String(erro)}`;
  }
}

/** O arquivo já importado vai ao resumo com a mensagem que diz quando foi importado; o outro, como pulado. */
function destinoDoPulado(ficha: Ficha): Passagem["destino"] {
  const pode = ficha.podeSalvar();
  if (pode !== true && pode.motivo === "duplicado") return { tipo: "duplicado", mensagem: pode.mensagem };
  return { tipo: "pulado" };
}
