import { Directive } from "@angular/core";
import { output } from "@angular/core";
import { signal } from "@angular/core";

/**
 * O arrasto de arquivos sobre a janela inteira. Uso: <div appArrasto (soltou)="...">, e o componente lê `arrastando`
 * com viewChild(Arrasto).
 * Por que diretiva? Os eventos de arrasto são API do navegador. A diretiva os deixa num lugar só, com a vida do
 * elemento.
 */
@Directive({
  selector: "[appArrasto]",
  host: {
    "(window:dragenter)": "entra($event)",
    "(window:dragleave)": "sai($event)",
    "(window:dragover)": "passa($event)",
    "(window:drop)": "solta($event)",
  },
})
export class Arrasto {
  /** Os arquivos soltos juntos, na ordem em que chegaram. */
  readonly soltou = output<readonly File[]>();

  private readonly atual = signal(false);
  /** Há arquivos sendo arrastados sobre a janela. */
  readonly arrastando = this.atual.asReadonly();
  // o dragenter e o dragleave disparam também ao passar de um elemento a outro dentro da janela
  private entradas = 0;

  protected entra(evento: DragEvent): void {
    if (!temArquivos(evento)) return;
    evento.preventDefault();
    this.entradas++;
    this.atual.set(true);
  }

  protected sai(evento: DragEvent): void {
    if (!temArquivos(evento)) return;
    this.entradas = Math.max(0, this.entradas - 1);
    this.atual.set(this.entradas > 0);
  }

  /** O navegador só aceita o soltar sobre quem cancela o dragover. */
  protected passa(evento: DragEvent): void {
    if (temArquivos(evento)) evento.preventDefault();
  }

  protected solta(evento: DragEvent): void {
    if (!temArquivos(evento)) return;
    // sem o preventDefault, o navegador abriria o arquivo no lugar do app
    evento.preventDefault();
    this.entradas = 0;
    this.atual.set(false);
    const arquivos = Array.from(evento.dataTransfer?.files ?? []);
    if (arquivos.length > 0) this.soltou.emit(arquivos);
  }
}

/** O arrasto de texto ou de um link não interessa: só o de arquivos. */
function temArquivos(evento: DragEvent): boolean {
  return evento.dataTransfer?.types.includes("Files") ?? false;
}
