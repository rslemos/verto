import type { ConsultaImportado } from "../angular/app/estencil/documento";
import type { Documento } from "../angular/app/estencil/documento";

/** Um documento com o conteúdo e o nome dados, sem PDF, nunca importado. */
export function documentoDeTeste(conteudo: BlobPart, nome: string, tipo = ""): Documento {
  const blob = new Blob([conteudo], { type: tipo });
  return { nome, comoBlob: () => blob, comoPdf: async () => undefined, jaImportado: async () => undefined };
}

/** A consulta de um banco sem nenhum arquivo gravado. */
export const nuncaImportado: ConsultaImportado = async () => undefined;
