import { Injectable } from "@angular/core";

/**
 * As janelas do app: cada caso de uso abre na sua.
 * Por que serviço? Abrir e fechar janela é API do navegador. O serviço a deixa num lugar só.
 */
@Injectable({ providedIn: "root" })
export class Janelas {
  /**
   * Abre a URL numa janela nova. Sem `opener`, a janela nova roda em outro processo: um cálculo longo numa janela não
   * congela a outra.
   */
  abre(url: string): void {
    window.open(url, "_blank", "noopener");
  }

  /** Fecha esta janela. */
  fecha(): void {
    window.close();
  }
}
