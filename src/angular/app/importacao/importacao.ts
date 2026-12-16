import { Component } from "@angular/core";
import { computed } from "@angular/core";
import { inject } from "@angular/core";
import { signal } from "@angular/core";
import { MatButton } from "@angular/material/button";
import { Confirmation } from "../confirmation/confirmation";
import type { PosicaoNoLote } from "../confirmation/confirmation";
import { Database } from "../database";
import { DropZone } from "../drop-zone/drop-zone";
import { ApresentaFicha } from "../estencil/apresenta-ficha";
import { procuraImportado } from "../estencil/arquivo";
import { DocumentoAberto } from "../estencil/documento";
import { ESTENCEIS } from "../estencil/estenceis";
import type { Ficha } from "../estencil/ficha";
import { EstencilOfuscadora } from "../estencil/ofuscadora/ofuscadora";
import { Pipeline } from "../estencil/pipeline";
import { EstencilZero } from "../estencil/zero/zero";

/** Os arquivos recebidos juntos. Todos passam pelo mesmo pipeline, um por vez, na ordem em que chegaram. */
interface Lote {
  readonly pipeline: Pipeline;
  readonly arquivos: readonly File[];
  /** Os estênceis no automático: os arquivos deles são salvos sem tela. */
  readonly automaticos: Set<string>;
  /** O usuário pediu pular todos os arquivos já importados: eles são pulados sem tela. */
  pulaDuplicados: boolean;
}

type Estado =
  | { readonly etapa: "drop" }
  /** O automático salva, sem tela, o arquivo da posição dada no lote. */
  | { readonly etapa: "importando"; readonly lote: Lote; readonly posicao: number }
  | {
      readonly etapa: "confirmacao";
      readonly lote: Lote;
      /** A posição do arquivo da confirmação no lote. */
      readonly posicao: number;
      readonly documento: DocumentoAberto;
      readonly ficha: Ficha;
      /** Por que o automático parou neste arquivo, quando o estêncil aceitou salvar, mas o salvar falhou. */
      readonly aviso?: string;
    };

@Component({
  imports: [Confirmation, DropZone, ApresentaFicha, MatButton],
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
  `],
})
export class Importacao {
  private readonly estenceis = inject(ESTENCEIS);
  private readonly zero = new EstencilZero();
  private readonly ofuscadora = new EstencilOfuscadora();
  private readonly db = inject(Database);

  protected readonly estado = signal<Estado>({ etapa: "drop" });
  /** A posição do arquivo da confirmação no lote. O lote de um arquivo só não tem posição. */
  protected readonly posicaoNoLote = computed((): PosicaoNoLote | undefined => {
    const estado = this.estado();
    if (estado.etapa !== "confirmacao" || estado.lote.arquivos.length === 1) return undefined;
    return { numero: estado.posicao + 1, total: estado.lote.arquivos.length };
  });
  /** Armado por Alt+clique na área de soltar; vale para um lote só. */
  protected readonly ofuscando = signal(false);
  /** A tela em que um clique já está trabalhando. */
  private ocupada: Estado | undefined;
  /** O lote que o usuário não parou. */
  private emAndamento: Lote | undefined;

  protected async recebe(arquivos: readonly File[]): Promise<void> {
    // um pipeline novo a cada lote: as sessões dos estênceis começam do zero.
    // A ofuscadora ainda não usa o vencedor: nenhum estêncil precisa ler o arquivo.
    const pipeline = this.ofuscando() ? new Pipeline([], this.ofuscadora) : new Pipeline(this.estenceis, this.zero);
    this.ofuscando.set(false);
    const lote = { pipeline, arquivos, automaticos: new Set<string>(), pulaDuplicados: false };
    this.emAndamento = lote;
    await this.abre(lote, 0);
  }

  /** Com `aosProximos`, o estêncil do arquivo entra no automático. */
  protected async confirma(lote: Lote, ficha: Ficha, aosProximos: boolean): Promise<void> {
    await this.semRepetir(async () => {
      if (aosProximos) lote.automaticos.add(ficha.estencilId);
      await ficha.salva();
      await this.avanca();
    });
  }

  /** Com `todosOsDuplicados`, os próximos arquivos já importados são pulados sem tela. */
  protected async cancela(lote: Lote, todosOsDuplicados: boolean): Promise<void> {
    await this.semRepetir(async () => {
      if (todosOsDuplicados) lote.pulaDuplicados = true;
      await this.avanca();
    });
  }

  /** Os arquivos já gravados ficam. O arquivo da confirmação e os seguintes ficam de fora. */
  protected async para(): Promise<void> {
    await this.semRepetir(async () => {
      this.emAndamento = undefined;
      await this.troca({ etapa: "drop" });
    });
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

  /** Passa ao próximo arquivo do lote. */
  private async avanca(): Promise<void> {
    const estado = this.estado();
    if (estado.etapa === "confirmacao") await this.abre(estado.lote, estado.posicao + 1);
  }

  /**
   * Põe na confirmação o arquivo da posição dada no lote. Depois do último arquivo, volta à área de soltar.
   * O arquivo de um estêncil no automático é salvo sem tela. Outro impedimento, ou erro ao salvar, tira o estêncil
   * do automático: a tela do arquivo abre, com a mensagem. O arquivo já importado só é pulado sem tela quando o
   * usuário pede pular todos os duplicados.
   */
  private async abre(lote: Lote, posicao: number): Promise<void> {
    const arquivo = lote.arquivos[posicao];
    if (!arquivo) return this.troca({ etapa: "drop" });
    // a importação abre o documento e o fecha: o documento fica aberto enquanto a confirmação está na tela
    const documento = new DocumentoAberto(arquivo, conteudo => procuraImportado(this.db, conteudo));
    let ficha: Ficha;
    try {
      ficha = await lote.pipeline.extrai(documento);
    } catch (erro) {
      await documento[Symbol.asyncDispose]();
      throw erro;
    }
    // o usuário pode parar o lote durante a leitura
    if (this.emAndamento !== lote) return documento[Symbol.asyncDispose]();
    const pode = ficha.podeSalvar();
    // o duplicado é como um estêncil à parte: o automático do estêncil não o cobre
    const duplicado = pode !== true && pode.motivo === "duplicado";
    if (duplicado && lote.pulaDuplicados) {
      await documento[Symbol.asyncDispose]();
      return this.abre(lote, posicao + 1);
    }
    const automatico = lote.automaticos.has(ficha.estencilId);
    let aviso: string | undefined;
    if (automatico && pode === true) {
      await this.troca({ etapa: "importando", lote, posicao });
      aviso = await salvaOuAvisa(ficha);
      if (aviso === undefined) {
        await documento[Symbol.asyncDispose]();
        return this.abre(lote, posicao + 1);
      }
      // o usuário pode parar o lote enquanto o automático salva
      if (this.emAndamento !== lote) return documento[Symbol.asyncDispose]();
    }
    // outro impedimento, ou erro ao salvar: o usuário decide na tela, e os próximos do estêncil voltam a ter tela
    if (automatico && !duplicado) lote.automaticos.delete(ficha.estencilId);
    await this.troca({ etapa: "confirmacao", lote, posicao, documento, ficha, ...(aviso !== undefined && { aviso }) });
  }

  /** Passa ao estado novo. O documento da confirmação anterior, se houver, é fechado: o automático fecha o seu. */
  private async troca(novo: Estado): Promise<void> {
    const anterior = this.estado();
    this.estado.set(novo);
    if (anterior.etapa === "confirmacao") await anterior.documento[Symbol.asyncDispose]();
  }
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
