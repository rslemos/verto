/** Quem leu o arquivo, como aparece no cabeçalho da confirmação: o texto, e o ícone só com o seu texto alternativo. */
export type Badge =
  | { readonly texto: string }
  | { readonly texto: string; readonly icone: string; readonly alt: string };
