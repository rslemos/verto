const UNITS = ["B", "KB", "MB", "GB"] as const;
const sizeFormat = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

// mesmo arredondamento da exibição: a unidade é decidida pelo que vai aparecer na tela
function rounded(value: number): number {
  return Math.round(value * 10) / 10;
}

export function formatSize(bytes: number): string {
  let value = bytes;
  let unit = 0;
  while (rounded(value) >= 1024 && unit < UNITS.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${sizeFormat.format(value)} ${UNITS[unit]}`;
}
