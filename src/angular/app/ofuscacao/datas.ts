import { embaralha } from "./embaralha";

// Data do PDF (7.9.4): D:AAAAMMDDHHmmSS e fuso, cada parte depois do ano opcional.
const DATA_PDF = /^(D:)?(\d{4})(\d{2})?(\d{2})?(\d{2})?(\d{2})?(\d{2})?(.*)$/su;
const MAIS_ANTIGA = Date.UTC(2000, 0, 1);

/**
 * Quanto andar as datas do documento para a de criação cair num instante sorteado entre 2000 e agora. A mesma conta
 * vale para todas as datas, e a diferença entre elas fica.
 */
export function sorteiaDeslocamento(criacao: Date | undefined): number {
  const [n = 0] = crypto.getRandomValues(new Uint32Array(1));
  const alvo = MAIS_ANTIGA + n / 2 ** 32 * (Date.now() - MAIS_ANTIGA);
  return alvo - (criacao?.getTime() ?? alvo);
}

/** A data do PDF andada `ms`, no mesmo formato (as mesmas partes e o mesmo fuso). O que não é data é embaralhado. */
export function deslocaDataPdf(texto: string, ms: number): string {
  const partes = DATA_PDF.exec(texto);
  if (!partes) return embaralha(texto);
  const [, prefixo = "", ano = "", ...resto] = partes;
  const fuso = resto.pop() ?? "";
  const presentes = resto.filter(p => p !== undefined).length;
  const [mes = "01", dia = "01", hora = "00", minuto = "00", segundo = "00"] = resto;
  const data = new Date(Date.UTC(Number(ano), Number(mes) - 1, Number(dia), Number(hora), Number(minuto), Number(segundo)) + ms);
  const novas = [data.getUTCMonth() + 1, data.getUTCDate(), data.getUTCHours(), data.getUTCMinutes(), data.getUTCSeconds()]
    .slice(0, presentes).map(n => String(n).padStart(2, "0"));
  return `${prefixo}${String(data.getUTCFullYear()).padStart(4, "0")}${novas.join("")}${fuso}`;
}
