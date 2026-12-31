/**
 * O próprio valor, quando ele existe; `undefined` é erro. Para quando o código garante o valor e o TypeScript não
 * consegue ver, como um índice dentro do tamanho da lista.
 * A mensagem pode ser uma função, chamada só no erro: num trecho quente, montar o texto a cada chamada custa caro.
 */
export function nonUndefined<T>(
  value: T | undefined, message: string | (() => string) = "Valor inesperado: undefined",
): T {
  if (value === undefined) throw new Error(typeof message === "string" ? message : message());
  return value;
}
