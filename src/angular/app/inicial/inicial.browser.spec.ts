import { Component } from "@angular/core";
import { inject } from "@angular/core";
import { provideLocationMocks } from "@angular/common/testing";
import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { RouterTestingHarness } from "@angular/router/testing";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import { Entrega } from "../importacao/entrega";
import { Inicial } from "./inicial";

/** No lugar da importação: mostra os arquivos que recebeu. */
@Component({
  template: `<p>importando {{ arquivos.join(", ") }}</p>`,
})
class ImportacaoFalsa {
  protected readonly arquivos = inject(Entrega).recebe()?.map(arquivo => arquivo.name) ?? [];
}

beforeEach(() => {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([{ path: "", component: Inicial }, { path: "importacao", component: ImportacaoFalsa }]),
      provideLocationMocks(),
    ],
  });
});

async function monta() {
  const harness = await RouterTestingHarness.create("/");
  return page.elementLocator(harness.fixture.nativeElement);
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
  it("cobre a janela com o véu enquanto o usuário arrasta arquivos sobre ela", async () => {
    const tela = await monta();

    arrasta("dragenter", ARQUIVO);
    await expect.element(tela.getByRole("status").getByText("Solte para importar")).toBeVisible();

    arrasta("dragleave", ARQUIVO);
    await expect.element(tela.getByRole("status")).not.toBeInTheDocument();
  });

  it("abre a importação com os arquivos soltos", async () => {
    const tela = await monta();

    arrasta("dragenter", ARQUIVO, OUTRO);
    arrasta("drop", ARQUIVO, OUTRO);

    await expect.element(tela.getByText("importando extrato.pdf, fatura.pdf")).toBeVisible();
  });
});
