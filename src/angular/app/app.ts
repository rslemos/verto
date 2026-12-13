import { Component } from "@angular/core";
import { inject } from "@angular/core";
import { signal } from "@angular/core";
import { Arquivos } from "./arquivos";
import type { Badge } from "./confirmation/badge";
import { Confirmation } from "./confirmation/confirmation";
import { baixa } from "./download";
import { DropZone } from "./drop-zone/drop-zone";
import { EstencilFeriasBndesForm } from "./estencil/bndes/ferias-form";
import { EstencilPagamentoBndesForm } from "./estencil/bndes/pagamento-form";
import type { TipoDePagamento } from "./estencil/bndes/tipo-pagamento";
import { DocumentoAberto } from "./estencil/documento";
import type { Extraido } from "./estencil/pipeline";
import { extrai } from "./estencil/pipeline";
import { EstencilZeroForm } from "./estencil/zero-form";
import { embaralhaNome } from "./ofuscacao/embaralha";
import { OfuscacaoForm } from "./ofuscacao/ofuscacao-form";
import type { Ofuscadora } from "./ofuscacao/ofuscadora";
import type { Pdf } from "./pdf/pdf";
import type { Retangulo } from "./pdf/visualizador";

type Estado =
  | { readonly etapa: "drop" }
  | {
    readonly etapa: "confirmacao";
    readonly file: File;
    /** Aberto enquanto a confirmação está na tela. */
    readonly documento: DocumentoAberto;
    /** `undefined` se o arquivo não é PDF. */
    readonly pdf: Pdf | undefined;
    readonly extraido: Extraido;
  }
  | {
    readonly etapa: "ofuscacao";
    readonly file: File;
    readonly ofuscadora: Ofuscadora;
    /** Aberto enquanto a ofuscação está na tela. */
    readonly documento: DocumentoAberto;
    readonly original: Pdf | undefined;
  };

const BNDES = { icone: "bndes.svg", alt: "BNDES" } as const;

function badge(extraido: Extraido): Badge {
  switch (extraido.estencilId) {
    case "zero": return { texto: "Não reconhecido" };
    case "pagamento-bndes": return { ...BNDES, texto: "Pagamento" };
    case "ferias-bndes": return { ...BNDES, texto: "Férias" };
  }
}

@Component({
  imports: [Confirmation, DropZone, EstencilFeriasBndesForm, EstencilPagamentoBndesForm, EstencilZeroForm, OfuscacaoForm],
  selector: "app-root",
  templateUrl: "./app.html",
})
export class App {
  private readonly arquivos = inject(Arquivos);

  protected readonly estado = signal<Estado>({ etapa: "drop" });
  protected readonly observacao = signal("");
  protected readonly tipoDePagamento = signal<TipoDePagamento | undefined>(undefined);
  /** Armado por Alt+clique na área de soltar; vale para um arquivo só. */
  protected readonly ofuscando = signal(false);
  protected readonly preservadas = signal("");
  protected readonly areas = signal<readonly Retangulo[]>([]);
  private salvando = false;

  protected readonly badge = badge;

  protected async recebe(file: File): Promise<void> {
    if (this.ofuscando()) {
      this.ofuscando.set(false);
      this.preservadas.set("");
      // sob demanda: a pdf-lib só é carregada por quem de fato ofusca, não na abertura do app
      const { Ofuscadora } = await import("./ofuscacao/ofuscadora");
      this.areas.set([]);
      const documento = new DocumentoAberto(file);
      const original = await documento.comoPdf();
      this.estado.set({ etapa: "ofuscacao", file, ofuscadora: await Ofuscadora.de(file), documento, original });
      return;
    }
    const documento = new DocumentoAberto(file);
    let extraido: Extraido;
    let pdf: Pdf | undefined;
    try {
      extraido = await extrai(documento);
      pdf = await documento.comoPdf();
    } catch (erro) {
      await documento[Symbol.asyncDispose]();
      throw erro;
    }
    this.observacao.set("");
    this.tipoDePagamento.set(undefined);
    this.estado.set({ etapa: "confirmacao", file, documento, pdf, extraido });
  }

  protected async confirma(file: File, extraido: Extraido): Promise<void> {
    // impede gravação dupla por clique repetido em Confirmar
    if (this.salvando) return;
    this.salvando = true;
    try {
      switch (extraido.estencilId) {
        case "zero":
          await this.arquivos.salvaEstencilZero(file, this.observacao());
          break;
        case "pagamento-bndes":
          await this.arquivos.salvaEstencilPagamentoBndes(file, extraido, this.tipoDePagamento());
          break;
        case "ferias-bndes":
          await this.arquivos.salvaEstencilFeriasBndes(file, extraido);
          break;
      }
      await this.volta();
    } finally {
      this.salvando = false;
    }
  }

  protected async ofusca(file: File, ofuscadora: Ofuscadora): Promise<void> {
    // impede download duplo por clique repetido em Confirmar
    if (this.salvando) return;
    this.salvando = true;
    try {
      // a configuração é do formulário, que a mantém em dia para a prévia
      baixa(await ofuscadora.resultadoOfuscado(), embaralhaNome(file.name));
      await this.volta();
    } finally {
      this.salvando = false;
    }
  }

  protected async cancela(): Promise<void> {
    await this.volta();
  }

  /** Volta à área de soltar, fechando o documento que a confirmação mantinha aberto. */
  private async volta(): Promise<void> {
    const estado = this.estado();
    this.estado.set({ etapa: "drop" });
    if (estado.etapa !== "drop") await estado.documento[Symbol.asyncDispose]();
  }
}
