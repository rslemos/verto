import { DocumentoAberto } from "./documento";
import type { DadosExtraidos } from "./estencil";
import type { Estencil } from "./estencil";
import type { Substituto } from "./estencil";
import { abreFicha } from "./ficha";
import type { Ficha } from "./ficha";

/**
 * Escolhe, entre os estênceis com que foi criado, o que melhor reconhece cada arquivo; o que nenhum reconhece fica
 * com o substituto.
 */
export class Pipeline {
  constructor(
    private readonly estenceis: readonly Estencil[],
    private readonly substituto: Substituto,
  ) {}

  async extrai(file: File): Promise<Ficha> {
    // o extraído não guarda nada do documento: fecha ao sair, com ou sem erro
    await using documento = new DocumentoAberto(file);
    // o extraído vencedor anda junto com o estêncil de origem até o abreFicha.
    // O compilador não confere esse par: na lista, todo estêncil tem o tipo geral Estencil.
    // A garantia vem deste laço, que monta o par logo depois do tentaExtrair.
    let melhor: { readonly estencil: Estencil; readonly extraido: DadosExtraidos } | undefined;
    for (const estencil of this.estenceis) {
      const extraido = await estencil.tentaExtrair(documento);
      if (extraido && (!melhor || extraido.confianca > melhor.extraido.confianca)) melhor = { estencil, extraido };
    }
    if (melhor) return abreFicha(melhor.estencil, melhor.extraido);
    return abreFicha(this.substituto, await this.substituto.tentaExtrair(documento));
  }
}
