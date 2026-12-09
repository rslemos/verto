/** Aplica `f` a cada valor do objeto, mantendo as chaves. */
export function mapeia<K extends string, A, B>(objeto: { readonly [C in K]: A }, f: (valor: A) => B): { [C in K]: B } {
  // o Object.fromEntries não sabe que as chaves são as mesmas: o tipo da entrada garante
  return Object.fromEntries(Object.entries<A>(objeto).map(([chave, valor]) => [chave, f(valor)])) as { [C in K]: B };
}
