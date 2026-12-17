import type { Documento } from "./documento";
import type { DadosExtraidos } from "./estencil";
import type { Estencil } from "./estencil";
import type { Ficha } from "./ficha";
import { Sessao } from "./ficha";

/**
 * Escolhe, entre os estênceis com que foi criado, o que melhor reconhece cada arquivo.
 * Cada estêncil tem a sua sessão, que dura enquanto o pipeline durar.
 */
export class Pipeline {
  private readonly estenceis: readonly { readonly estencil: Estencil; readonly sessao: Sessao }[];

  constructor(estenceis: readonly Estencil[]) {
    this.estenceis = estenceis.map(estencil => ({ estencil, sessao: new Sessao(estencil) }));
  }

  /**
   * A ficha do estêncil que melhor reconhece o documento; `undefined` se nenhum estêncil o reconhece.
   * Lê o documento sem fechá-lo: quem abriu o documento o fecha.
   */
  async extrai(documento: Documento): Promise<Ficha | undefined> {
    // o extraído vencedor anda junto com a sessão do estêncil de origem até o abreFicha.
    // O compilador não confere esse par: na lista, todo estêncil tem o tipo geral Estencil.
    // A garantia vem deste laço, que monta o par logo depois do tentaExtrair.
    let melhor: { readonly sessao: Sessao; readonly extraido: DadosExtraidos } | undefined;
    for (const { estencil, sessao } of this.estenceis) {
      const extraido = await estencil.tentaExtrair(documento);
      if (extraido && (!melhor || extraido.confianca > melhor.extraido.confianca)) melhor = { sessao, extraido };
    }
    return melhor && melhor.sessao.abreFicha(melhor.extraido, documento);
  }
}
