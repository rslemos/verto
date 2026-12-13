import { DocumentoAberto } from "./documento";
import type { DadosExtraidos } from "./estencil";
import type { Estencil } from "./estencil";
import type { Substituto } from "./estencil";

/**
 * Escolhe, entre os estênceis com que foi criado, o que melhor reconhece cada arquivo; o que nenhum reconhece fica
 * com o substituto.
 */
export class Pipeline<D extends DadosExtraidos> {
  constructor(
    private readonly estenceis: readonly Estencil<D>[],
    private readonly substituto: Substituto<D>,
  ) {}

  async extrai(file: File): Promise<D> {
    // o extraído não guarda nada do documento: fecha ao sair, com ou sem erro
    await using documento = new DocumentoAberto(file);
    let melhor: D | undefined;
    for (const estencil of this.estenceis) {
      const extraido = await estencil.tentaExtrair(documento);
      if (extraido && (!melhor || extraido.confianca > melhor.confianca)) melhor = extraido;
    }
    return melhor ?? await this.substituto.tentaExtrair(documento);
  }
}
