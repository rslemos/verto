import { Injectable } from "@angular/core";
import { embaralhaTexto } from "./embaralha";

// Só zeros (e separadores, sem letras): "0,00", "0", "0.000,00".
const ZERO = /^[^\p{L}1-9]*0[^\p{L}1-9]*$/u;

/**
 * O falso de cada texto original, lembrado enquanto o app está aberto: o mesmo valor sai igual em todo lugar, no
 * documento e entre documentos. Fica só em memória, porque o mapa guarda os originais.
 */
@Injectable({ providedIn: "root" })
export class Falsos {
  private readonly mapa = new Map<string, string>();

  falso(original: string): string {
    // zero fica fora do mapa: com o mesmo falso em toda parte, ele denunciaria cada linha zerada
    if (ZERO.test(original)) return embaralhaTexto(original);
    let falso = this.mapa.get(original);
    if (falso === undefined) {
      falso = embaralhaTexto(original);
      this.mapa.set(original, falso);
    }
    return falso;
  }
}
