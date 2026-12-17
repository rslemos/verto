import { Component } from "@angular/core";
import { effect } from "@angular/core";
import { ElementRef } from "@angular/core";
import { inject } from "@angular/core";
import { signal } from "@angular/core";
import { untracked } from "@angular/core";
import { viewChild } from "@angular/core";
import { Entrega } from "../importacao/entrega";
import { Arrasto } from "../util/arrasto";
import { Janelas } from "../util/janelas";
import { Transicao } from "../util/transicao";
import { Veu } from "../veu/veu";

@Component({
  imports: [Arrasto, Veu],
  selector: "app-inicial",
  template: `
    <ng-container appArrasto (soltou)="importa($event)"/>
    <input #seletor type="file" multiple hidden (change)="escolheu()">
    <div class="iniciadores">
      <button type="button" class="iniciador importar" aria-labelledby="importar" aria-describedby="importar-descricao"
        [class.no-veu]="veu()" (click)="seletor.click()">
        <svg class="icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
          stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
          <polyline points="14 2 14 8 20 8"/>
          <line x1="12" y1="11" x2="12" y2="18"/>
          <polyline points="9 15 12 18 15 15"/>
        </svg>
        <span id="importar" class="nome">Importar…</span>
        <span id="importar-descricao" class="descricao">
          Escolher arquivos, ou arrastá-los para qualquer janela do Verto
        </span>
      </button>
      <button type="button" class="iniciador" aria-labelledby="informe" aria-describedby="informe-descricao"
        (click)="janelas.abre('/informe')">
        <svg class="icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
          stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
          <polyline points="14 2 14 8 20 8"/>
          <polyline points="8 17 11 14 13 16 16 12"/>
        </svg>
        <span id="informe" class="nome">Predição do informe</span>
        <span id="informe-descricao" class="descricao">
          Prever ou explicar o informe de rendimentos a partir dos pagamentos
        </span>
      </button>
    </div>
    @if (veu()) {
      <app-veu titulo="Importar" explicacao="Solte para importar"/>
    }
  `,
  styles: [`
    :host {
      position: fixed;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--color-bg);
    }

    .iniciadores {
      display: grid;
      grid-auto-flow: column;
      grid-auto-columns: 310px;
      gap: 20px;
    }

    .iniciador {
      height: 176px;
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 6px;
      padding: 22px;
      text-align: left;
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: 12px;
      box-shadow: 0 2px 8px rgb(0 0 0 / .06);
      font: inherit;
      color: var(--color-text);
      cursor: pointer;
      transition: border-color .15s;

      &:hover,
      &:focus-visible {
        border-color: var(--mat-sys-primary);
        outline: none;
      }

      .icone {
        width: 40px;
        height: 40px;
        margin-bottom: auto;
        color: var(--mat-sys-primary);
      }

      .nome {
        font: var(--mat-sys-title-medium);
        font-weight: 700;
      }

      .descricao {
        font: var(--mat-sys-body-small);
        color: var(--color-text-secondary);
      }
    }

    // O Importar… sai do lugar e vira o cartão do véu: o arrasto abre o mesmo caso de uso que o clique. Cada parte
    // do botão vira a parte do cartão de mesmo nome (view-transition-name), na transição do navegador. O lugar do
    // botão fica marcado, e os outros botões não se mexem.
    .importar:not(.no-veu) {
      view-transition-name: importar;

      .icone {
        view-transition-name: importar-icone;
      }

      .nome {
        view-transition-name: importar-nome;
      }

      .descricao {
        view-transition-name: importar-descricao;
      }
    }

    .no-veu {
      border: 2px dashed var(--color-text-muted);
      background: transparent;
      box-shadow: none;

      > * {
        visibility: hidden;
      }
    }

    app-veu {
      --veu-cartao: importar;
      --veu-emblema: importar-icone;
      --veu-titulo: importar-nome;
      --veu-explicacao: importar-descricao;
    }
  `],
})
export class Inicial {
  private readonly entrega = inject(Entrega);
  protected readonly janelas = inject(Janelas);
  private readonly transicao = inject(Transicao);
  protected readonly arrasto = viewChild.required(Arrasto);
  /** O véu acompanha o arrasto, com a transição do botão ao cartão. */
  protected readonly veu = signal(false);
  private readonly seletor = viewChild.required<ElementRef<HTMLInputElement>>("seletor");

  constructor() {
    effect(() => {
      const arrastando = this.arrasto().arrastando();
      if (arrastando === untracked(this.veu)) return;
      void this.transicao.muda(arrastando ? "entra" : "sai", () => this.veu.set(arrastando));
    });
  }

  /** A janela de escolha de arquivo é do sistema: os arquivos escolhidos chegam pelo campo escondido. */
  protected async escolheu(): Promise<void> {
    const campo = this.seletor().nativeElement;
    const arquivos = Array.from(campo.files ?? []);
    // esvaziado, o campo avisa de novo quando o usuário escolhe os mesmos arquivos
    campo.value = "";
    if (arquivos.length === 0) return;
    // O Chromium bloqueia o window.open enquanto a janela de escolha de arquivo está ativa, e durante o evento change
    // ela ainda conta como ativa: a importação só abre na tarefa seguinte.
    await new Promise(proxima => setTimeout(proxima));
    await this.importa(arquivos);
  }

  protected async importa(arquivos: readonly File[]): Promise<void> {
    await this.entrega.entrega(arquivos);
  }
}
