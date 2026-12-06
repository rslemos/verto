// Reproduz g_format_size do GLib, que o GNOME usa para mostrar tamanhos: base 1000, uma casa decimal.
const UNITS = ["kB", "MB", "GB", "TB", "PB", "EB"] as const;

// printf("%.1f") do GLib arredonda o valor binário exato, com empate para o par. toFixed também usa o valor exato,
// mas desempata para cima. Em binário, os únicos empates exatos na segunda casa são ,25 e ,75.
function oneDecimal(value: number): string {
  if (Number.isInteger(value * 4) && !Number.isInteger(value * 2)) {
    const tenths = Math.floor(value * 10);
    return ((tenths % 2 === 0 ? tenths : tenths + 1) / 10).toFixed(1);
  }
  return value.toFixed(1);
}

export function formatSize(bytes: number): string {
  if (bytes < 1000) return `${bytes} ${bytes > 1 ? "bytes" : "byte"}`;

  let factor = 1000;
  let unit = 0;
  while (bytes >= factor * 1000 && unit < UNITS.length - 1) {
    factor *= 1000;
    unit++;
  }
  // espaço não separável entre número e unidade, como o GLib (nos bytes ele usa espaço comum)
  return `${oneDecimal(bytes / factor).replace(".", ",")} ${UNITS[unit]}`;
}
