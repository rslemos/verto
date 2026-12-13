import type { Texto } from "../pdf/pdf";
import type { Regiao } from "../pdf/visualizador";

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

/** Onde está cada valor lido, chaveado pelo caminho dele no resumo ("rubricas.0.proventos"). */
export function regioes(extracao: unknown, caminho = ""): Regiao<string>[] {
  if (ehTexto(extracao)) return [{ chave: caminho, local: extracao }];
  if (typeof extracao !== "object" || extracao === null) return [];
  return Object.entries(extracao).flatMap(([chave, item]) => regioes(item, caminho === "" ? chave : `${caminho}.${chave}`));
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

function ehTexto(valor: unknown): valor is Texto {
  return typeof valor === "object" && valor !== null
    && "texto" in valor && "pagina" in valor && "x" in valor && "y" in valor && "largura" in valor && "altura" in valor;
}
