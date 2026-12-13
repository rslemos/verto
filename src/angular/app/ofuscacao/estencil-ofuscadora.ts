import { baixa } from "../download";
import type { Documento } from "../estencil/documento";
import type { DadosExtraidos } from "../estencil/estencil";
import type { Final } from "../estencil/estencil";
import type { Marcas } from "../estencil/estencil";
import { embaralhaNome } from "./embaralha";
import { lePreservadas } from "./preservadas";

// spike(#21): a ofuscadora como final do modo ofuscar

export interface DadosExtraidosOfuscadora extends DadosExtraidos {
  readonly estencilId: "ofuscadora";
  /** Os textos dos rótulos do vencedor: a ofuscadora os preserva. Sem vencedor, nenhum. */
  readonly rotulos: readonly string[];
}

/** Informações extras dadas pelo usuário para a ofuscação: as palavras preservadas. */
export interface ComplementoOfuscadora {
  readonly preservadas: string;
}

export class EstencilOfuscadora implements Final<DadosExtraidosOfuscadora, ComplementoOfuscadora> {
  readonly id = "ofuscadora" as const;
  readonly badge = { texto: "Ofuscação" };

  // no modo ofuscar, a ofuscadora fica com todo arquivo, haja vencedor ou não
  async tentaExtrair(_documento: Documento, vencedor?: Marcas): Promise<DadosExtraidosOfuscadora> {
    return { estencilId: "ofuscadora", confianca: 1, rotulos: vencedor?.rotulos.map(r => r.texto) ?? [] };
  }

  complementoInicial(): ComplementoOfuscadora {
    return { preservadas: "" };
  }

  async formulario() {
    return (await import("./ofuscacao-form")).OfuscacaoForm;
  }

  // salvar, para a ofuscadora, é baixar o PDF ofuscado
  async salva(arquivo: File, extraido: DadosExtraidosOfuscadora, { preservadas }: ComplementoOfuscadora): Promise<void> {
    // sob demanda: a pdf-lib só é carregada por quem de fato ofusca, não na abertura do app
    const { Ofuscadora } = await import("./ofuscadora");
    const ofuscadora = await Ofuscadora.de(arquivo);
    // a ofuscadora protege palavras, não posições: protege os rótulos do vencedor como palavras até a #20
    ofuscadora.config = { preservadas: lePreservadas([preservadas, ...extraido.rotulos].join(" ")) };
    baixa(await ofuscadora.resultadoOfuscado(), embaralhaNome(arquivo.name));
  }
}
