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
