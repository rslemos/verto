import { Pipe } from "@angular/core";
import type { PipeTransform } from "@angular/core";

/** Centavos escritos em reais, como no informe: "1.234,56", e "-1.234,56" quando negativo. */
@Pipe({ name: "reais" })
export class Reais implements PipeTransform {
  transform(centavos: bigint): string {
    const sinal = centavos < 0n ? "-" : "";
    const absoluto = centavos < 0n ? -centavos : centavos;
    const inteiro = (absoluto / 100n).toString().replace(/\B(?=(\d{3})+$)/g, ".");
    const fracao = (absoluto % 100n).toString().padStart(2, "0");
    return `${sinal}${inteiro},${fracao}`;
  }
}
