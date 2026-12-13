import { DocumentoAberto } from "./documento";
import type { DadosExtraidos } from "./estencil";
import type { Estencil } from "./estencil";
import type { Final } from "./estencil";
import { abreFicha } from "./ficha";
import type { Ficha } from "./ficha";

/**
 * Escolhe, entre os estênceis com que foi criado, o que melhor reconhece cada arquivo. O final dado vê o documento
 * depois, com as marcas do vencedor: o final fica com o arquivo sem vencedor, e pode ficar com ele mesmo havendo um.
 */
export class Pipeline {
  constructor(private readonly estenceis: readonly Estencil[]) {}

  async extrai(file: File, final: Final): Promise<Ficha> {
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
    if (!melhor) return abreFicha(final, await final.tentaExtrair(documento, undefined));
    const doFinal = await final.tentaExtrair(documento, melhor.estencil.marcas(melhor.extraido));
    return doFinal ? abreFicha(final, doFinal) : abreFicha(melhor.estencil, melhor.extraido);
  }
}
