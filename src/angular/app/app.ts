import { Component } from "@angular/core";
import { inject } from "@angular/core";
import { signal } from "@angular/core";
import type { Badge } from "./confirmation/badge";
import { Confirmation } from "./confirmation/confirmation";
import { baixa } from "./download";
import { DropZone } from "./drop-zone/drop-zone";
import { EstencilFeriasBndesForm } from "./estencil/bndes/ferias-form";
import type { ComplementoPagamentoBndes } from "./estencil/bndes/pagamento";
import { EstencilPagamentoBndesForm } from "./estencil/bndes/pagamento-form";
import type { Extraido } from "./estencil/estenceis";
import { ESTENCEIS } from "./estencil/estenceis";
import { Pipeline } from "./estencil/pipeline";
import type { ComplementoEstencilZero } from "./estencil/zero";
import { EstencilZero } from "./estencil/zero";
import { EstencilZeroForm } from "./estencil/zero-form";
import { embaralhaNome } from "./ofuscacao/embaralha";
import { OfuscacaoForm } from "./ofuscacao/ofuscacao-form";
import type { Ofuscadora } from "./ofuscacao/ofuscadora";
import { lePreservadas } from "./ofuscacao/preservadas";

type Estado =
  | { readonly etapa: "drop" }
  | { readonly etapa: "confirmacao"; readonly file: File; readonly extraido: Extraido }
  | { readonly etapa: "ofuscacao"; readonly file: File; readonly ofuscadora: Ofuscadora };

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
  private readonly estenceis = inject(ESTENCEIS);
  private readonly zero = new EstencilZero();
  private readonly pipeline = new Pipeline<Extraido>(this.estenceis, this.zero);

  protected readonly estado = signal<Estado>({ etapa: "drop" });
  protected readonly complementoZero = signal<ComplementoEstencilZero>({ observacao: "" });
  protected readonly complementoPagamento = signal<ComplementoPagamentoBndes>({ tipo: undefined });
  /** Armado por Alt+clique na área de soltar; vale para um arquivo só. */
  protected readonly ofuscando = signal(false);
  protected readonly preservadas = signal("");
  private salvando = false;

  protected readonly badge = badge;

  protected async recebe(file: File): Promise<void> {
    if (this.ofuscando()) {
      this.ofuscando.set(false);
      this.preservadas.set("");
      // sob demanda: a pdf-lib só é carregada por quem de fato ofusca, não na abertura do app
      const { Ofuscadora } = await import("./ofuscacao/ofuscadora");
      this.estado.set({ etapa: "ofuscacao", file, ofuscadora: await Ofuscadora.de(file) });
      return;
    }
    const extraido = await this.pipeline.extrai(file);
    this.complementoZero.set({ observacao: "" });
    this.complementoPagamento.set({ tipo: undefined });
    this.estado.set({ etapa: "confirmacao", file, extraido });
  }

  protected async confirma(file: File, extraido: Extraido): Promise<void> {
    // impede gravação dupla por clique repetido em Confirmar
    if (this.salvando) return;
    this.salvando = true;
    try {
      // posições fixas da lista ESTENCEIS: se a ordem mudar, o compilador acusa o tipo errado do extraído
      const [pagamento, ferias] = this.estenceis;
      switch (extraido.estencilId) {
        case "zero":
          await this.zero.salva(file, extraido, this.complementoZero());
          break;
        case "pagamento-bndes":
          await pagamento.salva(file, extraido, this.complementoPagamento());
          break;
        case "ferias-bndes":
          await ferias.salva(file, extraido, {});
          break;
      }
      this.estado.set({ etapa: "drop" });
    } finally {
      this.salvando = false;
    }
  }

  protected async ofusca(file: File, ofuscadora: Ofuscadora): Promise<void> {
    // impede download duplo por clique repetido em Confirmar
    if (this.salvando) return;
    this.salvando = true;
    try {
      ofuscadora.config = { preservadas: lePreservadas(this.preservadas()) };
      baixa(await ofuscadora.resultadoOfuscado(), embaralhaNome(file.name));
      this.estado.set({ etapa: "drop" });
    } finally {
      this.salvando = false;
    }
  }

  protected cancela(): void {
    this.estado.set({ etapa: "drop" });
  }
}
