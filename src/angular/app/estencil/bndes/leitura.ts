/** Lê a data como o BNDES a escreve ("20.03.2026") e a devolve como o banco a recebe ("2026-03-20"). */
export function leData(texto: string | null): string {
  const partes = texto?.match(/^(\d\d)\.(\d\d)\.(\d{4})$/);
  if (!partes) throw new Error(`Data ilegível: ${String(texto)}`);
  const [, dia, mes, ano] = partes;
  return `${ano}-${mes}-${dia}`;
}

/**
 * Lê o valor como o BNDES o escreve ("1.234,56") e o devolve em centavos, sem passar por ponto flutuante.
 * O sinal de menos pode vir antes ("-65,15") ou depois ("65,15-"): os contracheques trazem os dois jeitos.
 * O ponto de milhar pode faltar ("2299750,00"): os comprovantes de férias antigos trazem números assim.
 */
export function leValor(texto: string): bigint {
  const partes = texto.match(/^(-?)(\d{1,3}(?:\.\d{3})*,\d\d|\d+,\d\d)(-?)$/);
  if (!partes) throw new Error(`Valor ilegível: ${texto}`);
  const [, antes, numero = "", depois] = partes;
  if (antes && depois) throw new Error(`Valor ilegível: ${texto}`);
  const centavos = BigInt(numero.replace(/[.,]/g, ""));
  return antes || depois ? -centavos : centavos;
}
