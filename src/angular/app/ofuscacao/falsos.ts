import { Injectable } from "@angular/core";
import { embaralhaTexto } from "./embaralha";

/**
 * O falso de cada texto original, lembrado enquanto o app está aberto: o mesmo valor sai igual em todo lugar, no
 * documento e entre documentos. Fica só em memória, porque o mapa guarda os originais.
 */
@Injectable({ providedIn: "root" })
export class Falsos {
  private readonly mapa = new Map<string, string>();

  falso(original: string): string {
    let falso = this.mapa.get(original);
    if (falso === undefined) {
      falso = embaralhaTexto(original);
      this.mapa.set(original, falso);
    }
    return falso;
  }
}
