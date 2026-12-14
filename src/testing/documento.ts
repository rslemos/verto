import type { Documento } from "../angular/app/estencil/documento";

/** Um documento com o conteúdo e o nome dados, sem PDF. */
export function documentoDeTeste(conteudo: BlobPart, nome: string, tipo = ""): Documento {
  const blob = new Blob([conteudo], { type: tipo });
  return { nome, comoBlob: () => blob, comoPdf: async () => undefined };
}
