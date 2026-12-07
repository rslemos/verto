function hex(texto: string): number {
  return parseInt(texto, 16);
}

/** UTF-16BE em hex, como o CMap escreve o destino. */
function utf16(texto: string): string {
  const unidades: number[] = [];
  for (let i = 0; i + 4 <= texto.length; i += 4) unidades.push(hex(texto.slice(i, i + 4)));
  return String.fromCharCode(...unidades);
}

/** Soma ao último caractere do destino, como manda o bfrange (<0010> <0019> <0030> leva 0x10..0x19 a "0".."9"). */
function desloca(destino: string, n: number): string {
  if (destino === "") return destino;
  const ultimo = destino.charCodeAt(destino.length - 1);
  return destino.slice(0, -1) + String.fromCharCode(ultimo + n);
}

/** Lê os blocos bfchar e bfrange de um CMap ToUnicode: código da fonte → texto. */
export function leToUnicode(cmap: string): Map<number, string> {
  const mapa = new Map<number, string>();

  for (const [, corpo = ""] of cmap.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
    for (const [, origem = "", destino = ""] of corpo.matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]*)>/g))
      mapa.set(hex(origem), utf16(destino));
  }

  for (const [, corpo = ""] of cmap.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    const faixas = corpo.matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*(?:<([0-9A-Fa-f]*)>|\[([^\]]*)\])/g);
    for (const [, de = "", ate = "", destino, lista] of faixas) {
      const inicio = hex(de);
      const fim = hex(ate);
      if (destino !== undefined) {
        const base = utf16(destino);
        for (let codigo = inicio; codigo <= fim; codigo++) mapa.set(codigo, desloca(base, codigo - inicio));
      } else {
        const destinos = [...(lista ?? "").matchAll(/<([0-9A-Fa-f]*)>/g)].map(([, d = ""]) => utf16(d));
        destinos.forEach((d, i) => { if (inicio + i <= fim) mapa.set(inicio + i, d); });
      }
    }
  }

  return mapa;
}
