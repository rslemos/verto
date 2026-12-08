/** Um pedaço do stream de conteúdo de uma página, com a posição em bytes para poder ser trocado no lugar. */
export type Token =
  | { readonly tipo: "string"; readonly hex: boolean; readonly bytes: Uint8Array; readonly inicio: number; readonly fim: number }
  | { readonly tipo: "numero"; readonly valor: number; readonly inicio: number; readonly fim: number }
  | { readonly tipo: "nome"; readonly valor: string; readonly inicio: number; readonly fim: number }
  | { readonly tipo: "operador"; readonly valor: string; readonly inicio: number; readonly fim: number }
  | { readonly tipo: "delimitador"; readonly valor: string; readonly inicio: number; readonly fim: number };

const ESPACO = new Set([0x00, 0x09, 0x0a, 0x0c, 0x0d, 0x20]);
const DELIMITADOR = new Set([...("()<>[]{}/%")].map(c => c.charCodeAt(0)));
const ESCAPES: Record<string, number> = { n: 0x0a, r: 0x0d, t: 0x09, b: 0x08, f: 0x0c };

function regular(b: number | undefined): boolean {
  return b !== undefined && !ESPACO.has(b) && !DELIMITADOR.has(b);
}

/** Lê os tokens de um stream de conteúdo (PDF 32000-1, 7.2 e 7.8). Imagem embutida (BI … ID … EI) é pulada inteira. */
export function tokeniza(dados: Uint8Array): Token[] {
  const tokens: Token[] = [];
  const latin1 = (de: number, ate: number) => String.fromCharCode(...dados.subarray(de, ate));
  let i = 0;

  while (i < dados.length) {
    const b = dados[i] ?? 0;
    const inicio = i;

    if (ESPACO.has(b)) {
      i++;
    } else if (b === 0x25 /* % */) {
      while (i < dados.length && dados[i] !== 0x0a && dados[i] !== 0x0d) i++;
    } else if (b === 0x28 /* ( */) {
      const bytes: number[] = [];
      let nivel = 1;
      i++;
      while (i < dados.length && nivel > 0) {
        const c = dados[i++] ?? 0;
        if (c === 0x5c /* \ */) {
          const e = dados[i++] ?? 0;
          const letra = String.fromCharCode(e);
          if (letra in ESCAPES) bytes.push(ESCAPES[letra] ?? 0);
          else if (e >= 0x30 && e <= 0x37) {
            let octal = e - 0x30;
            for (let k = 0; k < 2 && (dados[i] ?? 0) >= 0x30 && (dados[i] ?? 0) <= 0x37; k++) octal = octal * 8 + ((dados[i++] ?? 0) - 0x30);
            bytes.push(octal & 0xff);
          } else if (e === 0x0d) {
            if (dados[i] === 0x0a) i++;
          } else if (e !== 0x0a) bytes.push(e);
        } else {
          if (c === 0x28) nivel++;
          if (c === 0x29) nivel--;
          if (nivel > 0) bytes.push(c);
        }
      }
      tokens.push({ tipo: "string", hex: false, bytes: Uint8Array.from(bytes), inicio, fim: i });
    } else if (b === 0x3c /* < */ && dados[i + 1] === 0x3c) {
      i += 2;
      tokens.push({ tipo: "delimitador", valor: "<<", inicio, fim: i });
    } else if (b === 0x3e /* > */ && dados[i + 1] === 0x3e) {
      i += 2;
      tokens.push({ tipo: "delimitador", valor: ">>", inicio, fim: i });
    } else if (b === 0x3c) {
      i++;
      let digitos = "";
      while (i < dados.length && dados[i] !== 0x3e) {
        const c = String.fromCharCode(dados[i++] ?? 0);
        if (/[0-9A-Fa-f]/.test(c)) digitos += c;
      }
      i++;
      if (digitos.length % 2 === 1) digitos += "0";
      const bytes = Uint8Array.from(digitos.match(/../g) ?? [], par => parseInt(par, 16));
      tokens.push({ tipo: "string", hex: true, bytes, inicio, fim: i });
    } else if (b === 0x5b || b === 0x5d || b === 0x7b || b === 0x7d /* [ ] { } */) {
      i++;
      tokens.push({ tipo: "delimitador", valor: String.fromCharCode(b), inicio, fim: i });
    } else if (b === 0x2f /* / */) {
      i++;
      while (regular(dados[i])) i++;
      tokens.push({ tipo: "nome", valor: latin1(inicio, i), inicio, fim: i });
    } else {
      while (regular(dados[i])) i++;
      if (i === inicio) i++;
      const palavra = latin1(inicio, i);
      if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(palavra)) {
        tokens.push({ tipo: "numero", valor: Number(palavra), inicio, fim: i });
      } else {
        tokens.push({ tipo: "operador", valor: palavra, inicio, fim: i });
        // os dados da imagem embutida são binários: vão até o EI cercado de espaço
        if (palavra === "ID") {
          i++;
          while (i < dados.length && !(dados[i] === 0x45 && dados[i + 1] === 0x49 && ESPACO.has(dados[i - 1] ?? 0)
            && (i + 2 >= dados.length || ESPACO.has(dados[i + 2] ?? 0)))) i++;
        }
      }
    }
  }

  return tokens;
}

/** Uma troca de bytes no stream: [inicio, fim) vira `novo` (inicio === fim insere). */
export interface Troca {
  readonly inicio: number;
  readonly fim: number;
  readonly novo: Uint8Array;
}

/** Aplica as trocas, em ordem de posição; o resto do stream fica byte a byte. */
export function aplica(dados: Uint8Array, trocas: readonly Troca[]): Uint8Array {
  const partes: Uint8Array[] = [];
  let posicao = 0;
  // na mesma posição, inserção (fim === inicio) vem antes da substituição
  for (const troca of [...trocas].sort((a, b) => a.inicio - b.inicio || a.fim - b.fim)) {
    partes.push(dados.subarray(posicao, troca.inicio), troca.novo);
    posicao = troca.fim;
  }
  partes.push(dados.subarray(posicao));

  const saida = new Uint8Array(partes.reduce((total, p) => total + p.length, 0));
  let offset = 0;
  for (const parte of partes) {
    saida.set(parte, offset);
    offset += parte.length;
  }
  return saida;
}

/** String no mesmo formato do original: hex continua hex; literal escapa só o necessário. */
export function escreveString(bytes: Uint8Array, hex: boolean): Uint8Array {
  if (hex) return ascii(`<${Array.from(bytes, b => b.toString(16).toUpperCase().padStart(2, "0")).join("")}>`);
  const corpo = Array.from(bytes, b => {
    if (b === 0x28 || b === 0x29 || b === 0x5c) return `\\${String.fromCharCode(b)}`;
    if (b < 0x20 || b > 0x7e) return `\\${b.toString(8).padStart(3, "0")}`;
    return String.fromCharCode(b);
  }).join("");
  return ascii(`(${corpo})`);
}

/** Número curto, sem notação científica (que o PDF não aceita). */
export function escreveNumero(valor: number): Uint8Array {
  const texto = valor.toFixed(5).replace(/\.?0+$/, "");
  return ascii(texto === "-0" ? "0" : texto);
}

function ascii(texto: string): Uint8Array {
  return Uint8Array.from(texto, c => c.charCodeAt(0));
}
