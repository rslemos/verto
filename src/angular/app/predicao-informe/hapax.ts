import type { SomasDoAno } from "./somas";

/** Uma verba de um ano a predizer que nenhum ano de referência tem, e o valor dela no ano, em centavos. */
export interface Hapax {
  readonly codigo: string;
  readonly valor: bigint;
}

/**
 * Os hapax de cada ano a predizer: as verbas do ano que nenhum ano de referência tem. Uma fórmula conferida só nos anos
 * de referência não diz nada sobre essas verbas. Cada ano a predizer tem os seus, sem olhar os outros anos a predizer;
 * o ano sem hapax fica de fora.
 */
export function hapax(
  somas: readonly SomasDoAno[],
  aPredizer: readonly number[],
  referencia: readonly number[],
): ReadonlyMap<number, readonly Hapax[]> {
  const conhecidas = new Set(somas.filter(s => referencia.includes(s.ano)).flatMap(s => [...s.verbas.keys()]));
  return new Map(somas.filter(s => aPredizer.includes(s.ano)).flatMap(s => {
    const doAno = [...s.verbas]
      .filter(([codigo]) => !conhecidas.has(codigo))
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([codigo, valor]) => ({ codigo, valor }));
    return doAno.length === 0 ? [] : [[s.ano, doAno] as const];
  }));
}
