import type { Texto } from "../pdf/pdf";
import { mapeia } from "../util/objeto";

/** Retângulo da página como no pdf2xlsx.py (pdfplumber): x0, topo, x1, base, em pontos a partir do canto de cima. */
export type Caixa = readonly [x0: number, topo: number, x1: number, base: number];

/** Um texto fixo do formulário e a caixa onde ele deve estar. Com mais de um texto, vale qualquer um deles. */
export interface Rotulo {
  readonly texto: string | readonly string[];
  readonly caixa: Caixa;
}

/** Os textos cujo centro cai na caixa: tolera a medida aproximada da altura do texto. */
export function naCaixa(textos: readonly Texto[], [x0, topo, x1, base]: Caixa): Texto[] {
  return textos.filter(t => {
    const x = t.x + t.largura / 2;
    const y = t.y + t.altura / 2;
    return x0 <= x && x <= x1 && topo <= y && y <= base;
  });
}

/** A fração dos rótulos que estão nas caixas deles. */
export function fracaoDeRotulos(textos: readonly Texto[], rotulos: readonly Rotulo[]): number {
  const achados = rotulos.filter(r => naCaixa(textos, r.caixa).some(t => [r.texto].flat().includes(t.texto)));
  return achados.length / rotulos.length;
}

/**
 * O valor de um campo com o rótulo em cima: os textos da caixa abaixo da linha do rótulo, juntos num só. A linha do
 * rótulo é a primeira da caixa, esteja ou não escrita como o esperado.
 */
export function abaixoDoRotulo(textos: readonly Texto[], rotulo: Rotulo): Texto | undefined {
  const [primeiro, ...resto] = [...naCaixa(textos, rotulo.caixa)].sort((a, b) => a.y - b.y);
  if (!primeiro) return undefined;
  return junta(resto.filter(t => t.y >= primeiro.y + primeiro.altura / 2));
}

/**
 * O valor de um campo com o rótulo em cima ou ao lado: os textos da caixa menos o rótulo, juntos num só. O rótulo
 * precisa estar escrito como o esperado.
 */
export function foraDoRotulo(textos: readonly Texto[], rotulo: Rotulo): Texto | undefined {
  return junta(naCaixa(textos, rotulo.caixa).filter(t => ![rotulo.texto].flat().includes(t.texto)));
}

/** O valor de um campo sem rótulo: todos os textos da caixa, juntos num só. */
export function semRotulo(textos: readonly Texto[], caixa: Caixa): Texto | undefined {
  return junta(naCaixa(textos, caixa));
}

/**
 * O pedaço do texto entre dois caracteres, do `inicio` até antes do `fim`. O PDF não dá a largura de cada letra: a
 * caixa do pedaço é estimada pela proporção de caracteres.
 */
export function recorta(texto: Texto, inicio: number, fim: number): Texto {
  const porCaractere = texto.largura / texto.texto.length;
  return {
    ...texto,
    texto: texto.texto.slice(inicio, fim),
    x: texto.x + inicio * porCaractere,
    largura: (fim - inicio) * porCaractere,
  };
}

/** Os textos agrupados em linhas, de cima para baixo: cada linha junta num texto só. */
export function porLinha(textos: readonly Texto[]): Texto[] {
  const linhas: Texto[][] = [];
  for (const t of [...textos].sort((a, b) => a.pagina - b.pagina || a.y - b.y)) {
    const linha = linhas.at(-1);
    const primeiro = linha?.[0];
    // o mesmo texto da linha pode ter alturas um pouco diferentes: vale o meio da altura do primeiro
    if (linha && primeiro && primeiro.pagina === t.pagina && t.y < primeiro.y + primeiro.altura / 2) linha.push(t);
    else linhas.push([t]);
  }
  return linhas.flatMap(linha => junta(linha) ?? []);
}

function junta(textos: readonly Texto[]): Texto | undefined {
  const [primeiro, ...resto] = [...textos].sort((a, b) => a.y - b.y || a.x - b.x);
  if (!primeiro) return undefined;
  return resto.reduce((junto, t) => {
    const x = Math.min(junto.x, t.x);
    const y = Math.min(junto.y, t.y);
    return {
      texto: `${junto.texto} ${t.texto}`,
      pagina: junto.pagina,
      x,
      y,
      largura: Math.max(junto.x + junto.largura, t.x + t.largura) - x,
      altura: Math.max(junto.y + junto.altura, t.y + t.altura) - y,
    };
  }, primeiro);
}

/** Tabela de grade fixa: o cabeçalho com o rótulo de cada coluna, e as linhas de dados, todas da mesma altura. */
export interface TabelaFixa<C extends string> {
  readonly colunas: { readonly [K in C]: { readonly rotulo: string; readonly x0: number; readonly x1: number } };
  readonly cabecalho: { readonly topo: number; readonly base: number };
  readonly linhas: { readonly topo: number; readonly altura: number; readonly quantidade: number };
}

/** Uma linha da tabela, como lida: o texto de cada coluna e onde ele está no PDF. */
export type LinhaDaTabela<C extends string> = { readonly [K in C]: Texto | undefined };

/** Os rótulos do cabeçalho da tabela, cada um na caixa da sua coluna. */
export function rotulosDaTabela<C extends string>(tabela: TabelaFixa<C>): Rotulo[] {
  const { topo, base } = tabela.cabecalho;
  return Object.values<TabelaFixa<C>["colunas"][C]>(tabela.colunas)
    .map(({ rotulo, x0, x1 }) => ({ texto: rotulo, caixa: [x0, topo, x1, base] }));
}

/** As linhas da tabela que têm algum texto, de cima para baixo. */
export function linhasDaTabela<C extends string>(textos: readonly Texto[], tabela: TabelaFixa<C>): LinhaDaTabela<C>[] {
  const { topo, altura, quantidade } = tabela.linhas;
  return Array.from({ length: quantidade }, (_, i) => topo + i * altura)
    .map(y => mapeia(tabela.colunas, ({ x0, x1 }) => junta(naCaixa(textos, [x0, y, x1, y + altura]))))
    .filter(linha => Object.values<Texto | undefined>(linha).some(celula => celula !== undefined));
}
