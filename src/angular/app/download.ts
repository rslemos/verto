import { Injectable } from "@angular/core";

/** A fronteira do download: o teste a troca por um falso. */
@Injectable({ providedIn: "root" })
export class Download {
  /** Entrega o conteúdo como download; o Electron decide onde salvar. */
  baixa(dados: Blob, nome: string): void {
    const url = URL.createObjectURL(dados);
    const link = document.createElement("a");
    link.href = url;
    link.download = nome;
    link.click();
    // depois do clique, quando o download já pegou o conteúdo
    setTimeout(() => URL.revokeObjectURL(url));
  }
}
