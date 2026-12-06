const UNITS = ["B", "KB", "MB", "GB"] as const;
const sizeFormat = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

export function formatSize(bytes: number): string {
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${sizeFormat.format(value)} ${UNITS[unit]}`;
}
