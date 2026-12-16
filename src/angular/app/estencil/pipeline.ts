import type { Documento } from "./documento";
import type { DadosExtraidos } from "./estencil";
import type { Estencil } from "./estencil";
import type { Final } from "./estencil";
import type { Ficha } from "./ficha";
import { Sessao } from "./ficha";

/**
 * Escolhe, entre os estênceis com que foi criado, o que melhor reconhece cada arquivo. Quem decide é o final:
 * ele recebe a ficha do vencedor, se houver um, e devolve a ficha que fica com o arquivo.
 * Cada estêncil, e também o final, tem a sua sessão, que dura enquanto o pipeline durar.
 */
export class Pipeline {
  private readonly estenceis: readonly { readonly estencil: Estencil; readonly sessao: Sessao }[];
  private readonly sessaoDoFinal: Sessao;

  constructor(estenceis: readonly Estencil[], private readonly final: Final) {
    this.estenceis = estenceis.map(estencil => ({ estencil, sessao: new Sessao(estencil) }));
    this.sessaoDoFinal = new Sessao(final);
  }

  /** Lê o documento sem fechá-lo: quem abriu o documento o fecha. */
  async extrai(documento: Documento): Promise<Ficha> {
    // o extraído vencedor anda junto com a sessão do estêncil de origem até o abreFicha.
    // O compilador não confere esse par: na lista, todo estêncil tem o tipo geral Estencil.
    // A garantia vem deste laço, que monta o par logo depois do tentaExtrair.
    let melhor: { readonly sessao: Sessao; readonly extraido: DadosExtraidos } | undefined;
    for (const { estencil, sessao } of this.estenceis) {
      const extraido = await estencil.tentaExtrair(documento);
      if (extraido && (!melhor || extraido.confianca > melhor.extraido.confianca)) melhor = { sessao, extraido };
    }
    const vencedor = melhor && melhor.sessao.abreFicha(melhor.extraido, documento);
    return this.final.finaliza(documento, vencedor, this.sessaoDoFinal);
  }
}
