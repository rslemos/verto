/** Lê a data como o BNDES a escreve ("20.03.2026") e a devolve como o banco a recebe ("2026-03-20"). */
export function leData(texto: string | null): string {
  const partes = texto?.match(/^(\d\d)\.(\d\d)\.(\d{4})$/);
  if (!partes) throw new Error(`Data ilegível: ${String(texto)}`);
  const [, dia, mes, ano] = partes;
  return `${ano}-${mes}-${dia}`;
}
