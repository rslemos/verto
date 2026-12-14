import type { Texto } from "../pdf/pdf";

/** Uma extração sem as posições: cada `Texto` vira só o texto, e o que não foi lido vira `null`. */
export type Resumo<T> =
  T extends Texto ? string :
  T extends undefined ? null :
  T extends readonly (infer E)[] ? readonly Resumo<E>[] :
  T extends object ? { readonly [K in keyof T]-?: Resumo<T[K]> } :
  T;

/** O resumo da extração: mesma estrutura, de modo que o mesmo caminho leva do valor resumido à posição dele no PDF. */
export function resumo<T>(extracao: T): Resumo<T> {
  // a recursão não tem como acompanhar o tipo condicional: o Resumo<T> descreve exatamente o que ela faz
  return resume(extracao) as Resumo<T>;
}

function resume(valor: unknown): unknown {
  if (valor === undefined) return null;
  if (ehTexto(valor)) return valor.texto;
  if (Array.isArray(valor)) return (valor as readonly unknown[]).map(resume);
  if (typeof valor === "object" && valor !== null) {
    return Object.fromEntries(Object.entries(valor).map(([chave, item]) => [chave, resume(item)]));
  }
  return valor;
}

/** Os textos lidos da extração, em qualquer profundidade: as regiões do PDF que têm um campo no resumo. */
export function trechos(extracao: object): readonly Texto[] {
  return junta(extracao);
}

function junta(valor: unknown): Texto[] {
  if (ehTexto(valor)) return [valor];
  if (typeof valor === "object" && valor !== null) return Object.values(valor).flatMap(junta);
  return [];
}

function ehTexto(valor: unknown): valor is Texto {
  return typeof valor === "object" && valor !== null
    && "texto" in valor && "pagina" in valor && "x" in valor && "y" in valor && "largura" in valor && "altura" in valor;
}
