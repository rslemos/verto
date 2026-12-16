import { Component } from "@angular/core";
import { computed } from "@angular/core";
import { input } from "@angular/core";
import { linkedSignal } from "@angular/core";
import { model } from "@angular/core";
import { output } from "@angular/core";
import { MatButton } from "@angular/material/button";
import { MatCheckbox } from "@angular/material/checkbox";
import { MatMenu } from "@angular/material/menu";
import { MatMenuItem } from "@angular/material/menu";
import { MatMenuTrigger } from "@angular/material/menu";
import type { Documento } from "../estencil/documento";
import type { Badge } from "../estencil/estencil";
import type { Impedimento } from "../estencil/estencil";
import type { Nome } from "../estencil/estencil";
import { formatSize } from "./format-size";

/** O lugar do arquivo no lote: o número, contado a partir de 1, e o total de arquivos. */
export interface PosicaoNoLote {
  readonly numero: number;
  readonly total: number;
}

@Component({
  selector: "app-confirmation",
  imports: [MatButton, MatCheckbox, MatMenu, MatMenuItem, MatMenuTrigger],
  template: `
    <header>
      <div class="metadata">
        <div class="name" [title]="documento().nome">{{ documento().nome }}</div>
        <div class="details">
          <span>{{ size() }}</span>
          <span>{{ tipo() || "tipo desconhecido" }}</span>
        </div>
      </div>
      <!-- o selo diz o que vai acontecer com o arquivo; o menu dele troca isso, discreto (ofuscar é coisa de
           desenvolvedor) -->
      <button matButton="outlined" class="selo" type="button" [matMenuTriggerFor]="acoesDoArquivo"
        [attr.aria-label]="badge().texto + ': o que fazer com o arquivo'">
        @if (icone(); as i) {
          <img matButtonIcon [src]="i.icone" [alt]="i.alt"/>
        }
        {{ badge().texto }}
        <svg matButtonIcon iconPositionEnd viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5z"/></svg>
      </button>
      <mat-menu #acoesDoArquivo xPosition="before">
        @for (a of acoes(); track a) {
          <button mat-menu-item role="menuitemradio" type="button" [attr.aria-checked]="a === acao()"
            (click)="acao.set(a)">
            <svg matMenuItemIcon class="marca" [class.marcada]="a === acao()" viewBox="0 0 24 24"
              aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>
            {{ a }}
          </button>
        }
      </mat-menu>
    </header>

    <main>
      <ng-content/>
    </main>

    <footer>
      @let pode = podeConfirmar();
      @if (pode !== true) {
        <p class="impedimento">{{ pode.mensagem }}</p>
      } @else if (aviso(); as a) {
        <p class="impedimento">{{ a }}</p>
      }
      <div class="arquivo">
        @if (lote(); as l) {
          @if (l.numero < l.total) {
            @if (duplicado()) {
              <mat-checkbox [checked]="aosProximos()" (change)="aosProximos.set($event.checked)">
                Pular todos os duplicados
              </mat-checkbox>
            } @else {
              <mat-checkbox [checked]="aosProximos()" (change)="aosProximos.set($event.checked)"
                [disabled]="pode !== true">
                Aplicar aos próximos {{ nome().plural }}
              </mat-checkbox>
            }
          }
          <span class="posicao">{{ l.numero }} de {{ l.total }}</span>
        }
        @if (lote()) {
          <div class="pular">
            <button matButton="outlined" type="button"
              (click)="cancelled.emit({ todosOsDuplicados: duplicado() && aosProximos() })">Pular</button>
            <button matButton="outlined" class="mais" type="button" aria-label="Mais opções"
              [matMenuTriggerFor]="opcoes">
              <!-- a seta do menu, como a do mat-select -->
              <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M7 10l5 5 5-5z"/></svg>
            </button>
            <mat-menu #opcoes xPosition="before" yPosition="above">
              <button mat-menu-item type="button" (click)="stopped.emit()">Interromper o processo</button>
            </mat-menu>
          </div>
        } @else {
          <button matButton type="button" (click)="cancelled.emit({ todosOsDuplicados: false })">Cancelar</button>
        }
        <button matButton="filled" type="button" [disabled]="pode !== true"
          (click)="confirmed.emit({ aosProximos: aosProximos() })">{{ acao() }}</button>
      </div>
    </footer>
  `,
  styles: [`
    // o form projetado no main põe o próprio conteúdo na área "conteudo" (Conteudo)
    :host {
      position: fixed;
      inset: 16px;
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: auto minmax(0, 1fr) auto;
      grid-template-areas: "header" "conteudo" "footer";
      overflow: hidden;
      background-color: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: 12px;
      box-shadow: 0 2px 8px rgb(0 0 0 / .08);
    }

    // com PDF, ele fica na coluna da esquerda, de cima a baixo: o cabeçalho e o rodapé ficam perto do form
    :host:has(app-visualizador-pdf) {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      grid-template-areas: "pdf header" "pdf conteudo" "pdf footer";
    }

    header {
      grid-area: header;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      padding: 14px 20px;
      background-color: var(--color-surface-header);
      border-bottom: 1px solid var(--color-border);
    }

    .name {
      max-width: 60ch;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font: var(--mat-sys-title-medium);
      font-weight: 600;
    }

    .details {
      display: flex;
      gap: 16px;
      font: var(--mat-sys-body-medium);
      color: var(--color-text-secondary);
    }

    // o main não tem caixa: o que o form põe nele vira item do grid
    main {
      display: contents;
    }

    .metadata {
      min-width: 0;
    }

    // o selo continua com cara de chip, como era antes de ganhar o menu: neutro, baixo, de cantos pequenos
    .selo {
      height: 32px;
      padding: 0 8px 0 12px;
      gap: 8px;
      --mat-button-outlined-container-shape: var(--mat-sys-corner-small);
      --mat-button-outlined-outline-color: var(--color-border);
      --mat-button-outlined-label-text-color: var(--mat-sys-on-surface-variant);
      --mat-button-outlined-label-text-font: var(--mat-sys-label-large-font);
      --mat-button-outlined-label-text-tracking: 0;
    }

    // o ícone do estêncil vem colorido: sem a cor do texto
    .selo img {
      width: auto;
      height: 18px;
      margin: 0;
    }

    .selo svg {
      width: 18px;
      height: 18px;
      margin: 0;
      fill: currentColor;
    }

    .marca {
      width: 18px;
      height: 18px;
      margin-right: 12px;
      flex-shrink: 0;
      visibility: hidden;
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
    }

    .marca.marcada {
      visibility: visible;
    }

    // a mensagem fica numa linha própria, acima dos botões: assim a barra dos botões não aperta
    footer {
      grid-area: footer;
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 12px 20px;
      border-top: 1px solid var(--color-border);
    }

    .arquivo {
      display: flex;
      gap: 8px;
      margin-left: auto;
    }

    // o Pular e o seu menu formam um botão dividido, como o split button do M3: os cantos de dentro ficam pequenos
    .pular {
      display: flex;
      gap: 2px;
    }

    .pular > :first-child {
      border-top-right-radius: 4px;
      border-bottom-right-radius: 4px;
    }

    .mais {
      min-width: 0;
      padding: 0 8px;
      border-top-left-radius: 4px;
      border-bottom-left-radius: 4px;
    }

    .mais svg {
      fill: currentColor;
    }

    // ao lado dos botões: é para o rodapé que o usuário olha para ver o progresso
    .posicao {
      align-self: center;
      // longe do aplicar aos próximos, à esquerda, e dos botões, à direita
      margin: 0 8px;
      font: var(--mat-sys-body-medium);
      color: var(--color-text-secondary);
    }

    .impedimento {
      margin: 0;
      color: var(--mat-sys-error);
      font: var(--mat-sys-body-medium);
    }
  `],
})
export class Confirmation {
  readonly documento = input.required<Documento>();
  readonly badge = input.required<Badge>();
  readonly nome = input.required<Nome>();
  /** O que o usuário pode fazer com o arquivo, como "Importar" e "Ofuscar". */
  readonly acoes = input.required<readonly string[]>();
  /** A ação escolhida no menu do selo. É também o nome do botão principal. */
  readonly acao = model.required<string>();
  /** Só num lote: o arquivo sozinho não tem posição. */
  readonly lote = input<PosicaoNoLote>();
  /** `true`, ou o impedimento: o botão principal fica desligado, e a mensagem aparece ao lado. */
  readonly podeConfirmar = input<true | Impedimento>(true);
  /** Um problema que não impede confirmar, como o erro de uma tentativa anterior de salvar. */
  readonly aviso = input<string>();
  /** Com `aosProximos`, o usuário pede o mesmo para os próximos arquivos do estêncil, sem tela. */
  readonly confirmed = output<{ readonly aosProximos: boolean }>();
  /**
   * No lote, o botão se chama Pular: o usuário desiste só deste arquivo.
   * Com `todosOsDuplicados`, o usuário pede o mesmo para os próximos arquivos já importados, sem tela.
   */
  readonly cancelled = output<{ readonly todosOsDuplicados: boolean }>();
  /** Só no lote, pelo menu do Pular: o usuário desiste deste arquivo e dos seguintes. */
  readonly stopped = output<void>();

  /** O impedimento do arquivo é ser já importado. */
  protected readonly duplicado = computed(() => {
    const pode = this.podeConfirmar();
    return pode !== true && pode.motivo === "duplicado";
  });
  /**
   * Só no lote, e não no último arquivo. Desmarcado a cada arquivo.
   * No arquivo duplicado, vale para o Pular; nos outros, para o botão principal.
   */
  protected readonly aosProximos = linkedSignal(() => {
    this.documento();
    return false;
  });

  protected readonly size = computed(() => formatSize(this.documento().comoBlob().size));
  protected readonly tipo = computed(() => this.documento().comoBlob().type);
  protected readonly icone = computed(() => {
    const badge = this.badge();
    return "icone" in badge ? badge : undefined;
  });
}
