import type { Texto } from "../pdf/pdf";

/** Retângulo da página como no pdf2xlsx.py (pdfplumber): x0, topo, x1, base, em pontos a partir do canto de cima. */
export type Caixa = readonly [x0: number, topo: number, x1: number, base: number];

/** Um texto fixo do formulário e a caixa onde ele deve estar. */
export interface Rotulo {
  readonly texto: string;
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
  const achados = rotulos.filter(r => naCaixa(textos, r.caixa).some(t => t.texto === r.texto));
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
