import { Component } from "@angular/core";
import { input } from "@angular/core";
import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Locator } from "vitest/browser";
import { page } from "vitest/browser";
import { documentoDeTeste } from "../../../testing/documento";
import { pdfDeTeste } from "../../../testing/pdf";
import type { Documento } from "../estencil/documento";
import type { Badge } from "../estencil/estencil";
import type { Impedimento } from "../estencil/estencil";
import type { Pdf } from "../pdf/pdf";
import { VisualizadorPdf } from "../pdf/visualizador";
import { Confirmation } from "./confirmation";
import type { PosicaoNoLote } from "./confirmation";
import { Conteudo } from "./conteudo";
import { SemCaixa } from "./sem-caixa";

/** Um form como os dos estênceis: o host sem caixa, como a ficha o monta, e o conteúdo no Conteudo. */
@Component({
  selector: "app-form-falso",
  hostDirectives: [SemCaixa],
  imports: [Conteudo, VisualizadorPdf],
  template: `
    @if (pdf(); as pdf) {
      <app-visualizador-pdf [pdf]="pdf"/>
    }
    <app-conteudo>
      <p>formulário do estêncil</p>
      @for (linha of linhas(); track linha) {
        <p>linha {{ linha }}</p>
      }
    </app-conteudo>
  `,
})
class FormFalso {
  readonly linhas = input<readonly number[]>([]);
  readonly pdf = input<Pdf>();
}

// como o app usa a confirmação: com o form do estêncil projetado dentro
@Component({
  imports: [Confirmation, FormFalso],
  template: `
    <app-confirmation [documento]="documento()" [badge]="badge"
      [nome]="{ singular: 'pagamento do BNDES', plural: 'pagamentos do BNDES' }"
      [acoes]="acoes" [(acao)]="acao"
      [podeConfirmar]="podeConfirmar" [lote]="lote()" [aviso]="aviso"
      (confirmed)="confirmou = true; aosProximos = $event.aosProximos" (stopped)="parou = true"
      (cancelled)="cancelou = true; todosOsDuplicados = $event.todosOsDuplicados">
      <app-form-falso [linhas]="linhas" [pdf]="pdf"/>
    </app-confirmation>
  `,
})
class Hospedeiro {
  linhas: readonly number[] = [];
  pdf: Pdf | undefined = undefined;
  // signals: o teste troca o arquivo com a confirmação na tela
  readonly documento = signal(documentoDeTeste("%PDF-1.7", "contracheque.pdf", "application/pdf"));
  badge: Badge = { icone: "bndes.svg", alt: "BNDES", texto: "Pagamento" };
  podeConfirmar: true | Impedimento = true;
  readonly lote = signal<PosicaoNoLote | undefined>(undefined);
  aviso: string | undefined = undefined;
  readonly acoes = ["Importar", "Ofuscar"];
  acao = "Importar";
  confirmou = false;
  cancelou = false;
  parou = false;
  aosProximos = false;
  todosOsDuplicados = false;
}

function monta(
  { documento, badge, linhas, pdf, podeConfirmar = true, lote, aviso }: {
    documento?: Documento;
    badge?: Badge;
    linhas?: number;
    pdf?: Pdf;
    podeConfirmar?: true | Impedimento;
    lote?: PosicaoNoLote;
    aviso?: string;
  } = {},
) {
  const fixture = TestBed.createComponent(Hospedeiro);
  fixture.componentInstance.podeConfirmar = podeConfirmar;
  fixture.componentInstance.lote.set(lote);
  fixture.componentInstance.aviso = aviso;
  fixture.componentInstance.pdf = pdf;
  if (linhas) fixture.componentInstance.linhas = Array.from({ length: linhas }, (_, i) => i + 1);
  if (documento) fixture.componentInstance.documento.set(documento);
  if (badge) fixture.componentInstance.badge = badge;
  fixture.detectChanges();
  return { hospedeiro: fixture.componentInstance, tela: page.elementLocator(fixture.nativeElement) };
}

function caixa(elemento: Element | null): DOMRect {
  if (!elemento) throw new Error("elemento ausente");
  return elemento.getBoundingClientRect();
}

/** Escolhe no menu do selo o que fazer com o arquivo. */
async function escolhe(tela: Locator, acao: string): Promise<void> {
  await tela.getByRole("button", { name: /: o que fazer com o arquivo$/ }).click();
  await page.getByRole("menuitemradio", { name: acao }).click();
}

describe("Confirmation", () => {
  it("mostra o nome, o tamanho e o tipo do arquivo, e o estêncil que o reconheceu", async () => {
    const { tela } = monta();

    await expect.element(tela.getByText("contracheque.pdf")).toBeVisible();
    await expect.element(tela.getByText("8 bytes")).toBeVisible();
    await expect.element(tela.getByText("application/pdf")).toBeVisible();
    await expect.element(tela.getByText("Pagamento")).toBeVisible();
  });

  it("mostra no rodapé, ao lado dos botões, a posição do arquivo no lote", async () => {
    const { tela } = monta({ lote: { numero: 3, total: 47 } });
    const posicao = tela.getByRole("contentinfo").getByText("3 de 47");
    await expect.element(posicao).toBeVisible();

    const pular = caixa(tela.getByRole("button", { name: "Pular" }).element());
    expect(caixa(posicao.element()).right).toBeLessThanOrEqual(pular.left);
    expect(caixa(posicao.element()).right).toBeGreaterThan(pular.left - 50);
  });

  it("mostra o ícone do estêncil com o seu texto alternativo", async () => {
    const { tela } = monta();

    await expect.element(tela.getByRole("img", { name: "BNDES" })).toBeVisible();
  });

  it("mostra só o texto quando o estêncil não tem ícone", async () => {
    const { tela } = monta({ badge: { texto: "Não reconhecido" } });

    await expect.element(tela.getByText("Não reconhecido")).toBeVisible();
    expect(tela.getByRole("img").query()).toBeNull();
  });

  it("mostra no menu do selo a ação escolhida, e avisa quando o usuário escolhe outra", async () => {
    const { hospedeiro, tela } = monta();
    await tela.getByRole("button", { name: "Pagamento: o que fazer com o arquivo" }).click();
    await expect.element(page.getByRole("menuitemradio", { name: "Importar" })).toBeChecked();

    await page.getByRole("menuitemradio", { name: "Ofuscar" }).click();

    expect(hospedeiro.acao).toBe("Ofuscar");
  });

  it("dá ao botão principal o nome da ação escolhida", async () => {
    const { tela } = monta();

    await escolhe(tela, "Ofuscar");

    await expect.element(tela.getByRole("button", { name: "Ofuscar" })).toBeVisible();
    expect(tela.getByRole("button", { name: "Importar" }).query()).toBeNull();
  });

  it("diz quando o tipo do arquivo é desconhecido", async () => {
    const { tela } = monta({ documento: documentoDeTeste("x", "sem-extensao") });

    await expect.element(tela.getByText("tipo desconhecido")).toBeVisible();
  });

  it("mostra o formulário do estêncil", async () => {
    const { tela } = monta();

    await expect.element(tela.getByText("formulário do estêncil")).toBeVisible();
  });

  it("mantém o cabeçalho e o rodapé à vista quando o form é longo", async () => {
    const { tela } = monta({ linhas: 200 });

    await expect.element(tela.getByText("contracheque.pdf")).toBeInViewport();
    await expect.element(tela.getByRole("button", { name: "Importar" })).toBeInViewport();
    await expect.element(tela.getByText("linha 200", { exact: true })).not.toBeInViewport();
  });

  it("põe o PDF à esquerda, de cima a baixo, e o cabeçalho, o form e o rodapé à direita", async () => {
    const { tela } = monta({ pdf: await pdfDeTeste() });
    const documento = tela.getByRole("region", { name: "Documento" });
    await expect.element(documento).toBeVisible();

    const pdf = caixa(documento.element());
    const nome = caixa(tela.getByText("contracheque.pdf").element());
    const form = caixa(tela.getByText("formulário do estêncil").element());
    const confirmar = caixa(tela.getByRole("button", { name: "Importar" }).element());
    expect(pdf.top).toBeLessThan(nome.top);
    expect(pdf.bottom).toBeGreaterThan(confirmar.bottom);
    for (const direita of [nome, form, confirmar]) expect(direita.left).toBeGreaterThanOrEqual(pdf.right);
  });

  it("deixa o form sozinho quando não há PDF", async () => {
    const { tela } = monta();

    await expect.element(tela.getByText("formulário do estêncil")).toBeVisible();
    expect(tela.getByRole("toolbar", { name: "PDF" }).query()).toBeNull();
  });

  it("avisa quando o usuário confirma", async () => {
    const { hospedeiro, tela } = monta();

    await tela.getByRole("button", { name: "Importar" }).click();

    expect(hospedeiro.confirmou).toBe(true);
    expect(hospedeiro.cancelou).toBe(false);
  });

  it("não deixa confirmar enquanto há um impedimento, e mostra o porquê", async () => {
    const { tela } = monta({ podeConfirmar: { motivo: "invalido", mensagem: "Nota: falta preencher" } });

    await expect.element(tela.getByRole("button", { name: "Importar" })).toBeDisabled();
    await expect.element(tela.getByText("Nota: falta preencher")).toBeVisible();
  });

  it("põe a mensagem do impedimento acima dos botões, e a quebra só onde falta espaço", async () => {
    const mensagem = "Arquivo já importado em 20/03/2026 às 14:03,\ncomo pagamento do BNDES.";
    const { tela } = monta({ podeConfirmar: { motivo: "duplicado", mensagem } });
    const texto = tela.getByText(/^Arquivo já importado/);
    await expect.element(texto).toBeVisible();

    const alturaDaLinha = parseFloat(getComputedStyle(texto.element()).lineHeight);
    expect(Math.round(caixa(texto.element()).height / alturaDaLinha)).toBe(1);
    const botao = caixa(tela.getByRole("button", { name: "Importar" }).element());
    expect(caixa(texto.element()).bottom).toBeLessThanOrEqual(botao.top);
  });

  it("mostra o aviso, e deixa confirmar", async () => {
    const { tela } = monta({ aviso: "Erro ao salvar: sem conexão" });

    await expect.element(tela.getByText("Erro ao salvar: sem conexão")).toBeVisible();
    await expect.element(tela.getByRole("button", { name: "Importar" })).toBeEnabled();
  });

  it("avisa quando o usuário cancela", async () => {
    const { hospedeiro, tela } = monta();

    await tela.getByRole("button", { name: "Cancelar" }).click();

    expect(hospedeiro.cancelou).toBe(true);
    expect(hospedeiro.confirmou).toBe(false);
  });

  it("não oferece interromper o processo fora do lote", async () => {
    const { tela } = monta();

    await expect.element(tela.getByRole("button", { name: "Cancelar" })).toBeVisible();
    expect(tela.getByRole("button", { name: "Mais opções" }).query()).toBeNull();
  });

  it("no lote, chama o Cancelar de Pular", async () => {
    const { hospedeiro, tela } = monta({ lote: { numero: 3, total: 47 } });

    await tela.getByRole("button", { name: "Pular" }).click();

    expect(hospedeiro.cancelou).toBe(true);
    expect(tela.getByRole("button", { name: "Cancelar" }).query()).toBeNull();
  });

  it("avisa quando o usuário interrompe o processo pelo menu do Pular", async () => {
    const { hospedeiro, tela } = monta({ lote: { numero: 3, total: 47 } });

    await tela.getByRole("button", { name: "Mais opções" }).click();
    await page.getByRole("menuitem", { name: "Interromper o processo" }).click();

    expect(hospedeiro.parou).toBe(true);
    expect(hospedeiro.cancelou).toBe(false);
    expect(hospedeiro.confirmou).toBe(false);
  });

  it("põe o Pular e o Confirmar à direita", async () => {
    const { tela } = monta({ lote: { numero: 3, total: 47 } });
    const pular = tela.getByRole("button", { name: "Pular" });
    await expect.element(pular).toBeVisible();

    const meio = window.innerWidth / 2;
    expect(caixa(pular.element()).left).toBeGreaterThan(meio);
    expect(caixa(tela.getByRole("button", { name: "Importar" }).element()).left).toBeGreaterThan(meio);
  });

  it("no lote, oferece aplicar a confirmação aos próximos arquivos do estêncil", async () => {
    const { hospedeiro, tela } = monta({ lote: { numero: 3, total: 47 } });

    await tela.getByRole("checkbox", { name: "Aplicar aos próximos pagamentos do BNDES" }).click();
    await tela.getByRole("button", { name: "Importar" }).click();

    expect(hospedeiro.confirmou).toBe(true);
    expect(hospedeiro.aosProximos).toBe(true);
  });

  it("confirma só o arquivo com o aplicar aos próximos desmarcado", async () => {
    const { hospedeiro, tela } = monta({ lote: { numero: 3, total: 47 } });

    await tela.getByRole("button", { name: "Importar" }).click();

    expect(hospedeiro.confirmou).toBe(true);
    expect(hospedeiro.aosProximos).toBe(false);
  });

  it("desmarca o aplicar aos próximos quando o arquivo muda", async () => {
    const { hospedeiro, tela } = monta({ lote: { numero: 3, total: 47 } });
    const aosProximos = tela.getByRole("checkbox", { name: /^Aplicar aos próximos/ });
    await aosProximos.click();
    await expect.element(aosProximos).toBeChecked();

    hospedeiro.documento.set(documentoDeTeste("%PDF-1.7", "outro.pdf", "application/pdf"));
    hospedeiro.lote.set({ numero: 4, total: 47 });

    await expect.element(tela.getByText("outro.pdf")).toBeVisible();
    await expect.element(aosProximos).not.toBeChecked();
  });

  it("não oferece aplicar aos próximos no último arquivo do lote", async () => {
    const { tela } = monta({ lote: { numero: 47, total: 47 } });

    await expect.element(tela.getByText("47 de 47")).toBeVisible();
    expect(tela.getByRole("checkbox").query()).toBeNull();
  });

  it("não oferece aplicar aos próximos fora do lote", async () => {
    const { tela } = monta();

    await expect.element(tela.getByRole("button", { name: "Importar" })).toBeVisible();
    expect(tela.getByRole("checkbox").query()).toBeNull();
  });

  it("não deixa aplicar aos próximos enquanto há um impedimento", async () => {
    const { tela } = monta({
      lote: { numero: 3, total: 47 },
      podeConfirmar: { motivo: "invalido", mensagem: "Nota: falta preencher" },
    });

    await expect.element(tela.getByRole("checkbox", { name: /^Aplicar aos próximos/ })).toBeDisabled();
  });

  it("no arquivo duplicado do lote, oferece pular todos os duplicados no lugar do aplicar aos próximos", async () => {
    const { hospedeiro, tela } = monta({
      lote: { numero: 3, total: 47 },
      podeConfirmar: { motivo: "duplicado", mensagem: "Arquivo já importado" },
    });

    await tela.getByRole("checkbox", { name: "Pular todos os duplicados" }).click();
    await tela.getByRole("button", { name: "Pular" }).click();

    expect(hospedeiro.cancelou).toBe(true);
    expect(hospedeiro.todosOsDuplicados).toBe(true);
    expect(tela.getByRole("checkbox", { name: /^Aplicar aos próximos/ }).query()).toBeNull();
  });

  it("não pede pular os duplicados quando o usuário pula um arquivo que não é duplicado", async () => {
    const { hospedeiro, tela } = monta({ lote: { numero: 3, total: 47 } });

    await tela.getByRole("checkbox", { name: /^Aplicar aos próximos/ }).click();
    await tela.getByRole("button", { name: "Pular" }).click();

    expect(hospedeiro.cancelou).toBe(true);
    expect(hospedeiro.todosOsDuplicados).toBe(false);
  });
});
