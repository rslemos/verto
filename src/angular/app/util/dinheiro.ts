/** Centavos (ou centésimos) como o banco recebe um DECIMAL: "-1234.56". */
export function decimal(centesimos: bigint): string {
  const sinal = centesimos < 0n ? "-" : "";
  const absoluto = centesimos < 0n ? -centesimos : centesimos;
  return `${sinal}${absoluto / 100n}.${String(absoluto % 100n).padStart(2, "0")}`;
}
