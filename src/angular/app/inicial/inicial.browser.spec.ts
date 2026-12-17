import { Component } from "@angular/core";
import { inject } from "@angular/core";
import { signal } from "@angular/core";
import { provideLocationMocks } from "@angular/common/testing";
import { TestBed } from "@angular/core/testing";
import { ActivatedRoute } from "@angular/router";
import { provideRouter } from "@angular/router";
import { RouterTestingHarness } from "@angular/router/testing";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import { userEvent } from "vitest/browser";
import { JanelasFalsas } from "../../../testing/janelas";
import { Entrega } from "../importacao/entrega";
import { Janelas } from "../util/janelas";
import { Inicial } from "./inicial";

/** No lugar da importação: mostra os arquivos que recebeu. */
@Component({
  template: `<p>importando {{ arquivos().join(", ") }}</p>`,
})
class ImportacaoFalsa {
  protected readonly arquivos = signal<readonly string[]>([]);
  private readonly entrega = inject(Entrega);

  constructor() {
    void this.recebe(inject(ActivatedRoute).snapshot.queryParamMap.get("entrega") ?? "");
  }

  private async recebe(nome: string): Promise<void> {
    this.arquivos.set((await this.entrega.recebe(nome)).map(arquivo => arquivo.name));
  }
}

/** No lugar da previsão do informe: só diz onde está. */
@Component({
  template: `<p>previsão do informe</p>`,
})
class PrevisaoFalsa {}

beforeEach(() => {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: "", component: Inicial },
        { path: "importacao", component: ImportacaoFalsa },
        { path: "informe", component: PrevisaoFalsa },
      ]),
      provideLocationMocks(),
      { provide: Janelas, useClass: JanelasFalsas },
    ],
  });
});

async function monta() {
  const harness = await RouterTestingHarness.create("/");
  const tela = page.elementLocator(harness.fixture.nativeElement);
  // a janela de escolha de arquivo é do sistema: o arquivo escolhido chega pelo campo escondido que ela preenche
  const campo = tela.element().querySelector("input[type=file]");
  if (!(campo instanceof HTMLInputElement)) throw new Error("a janela inicial não tem o campo de arquivo");
  return { tela, seletor: page.elementLocator(campo) };
}

const ARQUIVO = new File(["%PDF-1.7"], "extrato.pdf", { type: "application/pdf" });
const OUTRO = new File(["%PDF-1.7"], "fatura.pdf", { type: "application/pdf" });

// o arrasto vem de outro programa (o gerenciador de arquivos), fora do alcance do navegador: é a fronteira simulada
function arrasta(tipo: "dragenter" | "dragleave" | "drop", ...arquivos: File[]): void {
  const dataTransfer = new DataTransfer();
  for (const arquivo of arquivos) dataTransfer.items.add(arquivo);
  document.body.dispatchEvent(new DragEvent(tipo, { bubbles: true, cancelable: true, dataTransfer }));
}

describe("Inicial", () => {
  it("oferece importar arquivos", async () => {
    const { tela } = await monta();

    await expect.element(tela.getByRole("button", { name: "Importar…" }))
      .toHaveAccessibleDescription("Escolher arquivos, ou arrastá-los para qualquer janela do Verto");
  });

  it("abre a previsão do informe numa janela própria", async () => {
    const { tela } = await monta();

    await tela.getByRole("button", { name: "Previsão do informe" }).click();

    await expect.element(tela.getByText("previsão do informe")).toBeVisible();
    expect(TestBed.inject(Janelas)).toMatchObject({ abertas: ["/informe"] });
  });

  it("abre a importação com os arquivos escolhidos", async () => {
    const { tela, seletor } = await monta();

    await userEvent.upload(seletor, [ARQUIVO, OUTRO]);

    await expect.element(tela.getByText("importando extrato.pdf, fatura.pdf")).toBeVisible();
  });

  it("cobre a janela com o véu enquanto o usuário arrasta arquivos sobre ela", async () => {
    const { tela } = await monta();

    arrasta("dragenter", ARQUIVO);
    await expect.element(tela.getByRole("status").getByText("Solte para importar")).toBeVisible();

    arrasta("dragleave", ARQUIVO);
    await expect.element(tela.getByRole("status")).not.toBeInTheDocument();
  });

  it("abre a importação com os arquivos soltos", async () => {
    const { tela } = await monta();

    arrasta("dragenter", ARQUIVO, OUTRO);
    arrasta("drop", ARQUIVO, OUTRO);

    await expect.element(tela.getByText("importando extrato.pdf, fatura.pdf")).toBeVisible();
  });
});
