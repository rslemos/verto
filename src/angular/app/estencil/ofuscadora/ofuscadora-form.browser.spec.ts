import { Component } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { PDFDocument } from "pdf-lib";
import { PDFName } from "pdf-lib";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import { userEvent } from "vitest/browser";
import { pdfDeTeste } from "../../../../testing/pdf";
import { Falsos } from "../../ofuscacao/falsos";
import { Ofuscacao } from "../../ofuscacao/ofuscacao";
import type { Pdf } from "../../pdf/pdf";
import type { ComplementoOfuscadora } from "./ofuscadora";
import type { DadosExtraidosOfuscadora } from "./ofuscadora";
import { EstencilOfuscadoraForm } from "./ofuscadora-form";

@Component({
  imports: [EstencilOfuscadoraForm],
  // a altura vem de quem usa o form, como na confirmação: sem ela, o PDF não tem onde desenhar as páginas
  template: `
    <div style="display: grid; height: 800px">
      <app-estencil-ofuscadora-form [extraido]="extraido" [(complemento)]="complemento" [pdf]="pdf"/>
    </div>
  `,
})
class Hospedeiro {
  extraido: DadosExtraidosOfuscadora = {
    estencilId: "ofuscadora", confianca: 0, ofuscacao: new Ofuscacao(new Blob(), new Falsos()),
  };
  complemento: ComplementoOfuscadora = { preservadas: "Nome Cargo" };
  pdf: Pdf | undefined = undefined;
}

/** Um PDF com o texto dado numa fonte que a ofuscadora sabe ler. */
async function comTexto(texto: string): Promise<Blob> {
  const doc = await PDFDocument.create();
  const pagina = doc.addPage();
  const fonte = doc.context.register(doc.context.obj({
    Type: "Font", Subtype: "Type1", BaseFont: "Helvetica", Encoding: "WinAnsiEncoding",
    FirstChar: 0, Widths: Array<number>(256).fill(500),
  }));
  pagina.node.set(PDFName.of("Resources"), doc.context.obj({ Font: { F1: fonte } }));
  pagina.node.set(PDFName.of("Contents"), doc.context.register(doc.context.flateStream(
    `BT /F1 24 Tf 50 700 Td (${texto}) Tj ET`,
  )));
  return new Blob([new Uint8Array(await doc.save())], { type: "application/pdf" });
}

/** Sem `arquivo`, a ofuscação recebe um arquivo vazio, e a prévia falha. */
function monta(preservadas = "Nome Cargo", { arquivo, pdf }: { arquivo?: Blob; pdf?: Pdf } = {}) {
  const fixture = TestBed.createComponent(Hospedeiro);
  fixture.componentInstance.complemento = { preservadas };
  fixture.componentInstance.pdf = pdf;
  if (arquivo) {
    const ofuscacao = new Ofuscacao(arquivo, new Falsos());
    fixture.componentInstance.extraido = { estencilId: "ofuscadora", confianca: 0, ofuscacao };
  }
  fixture.detectChanges();
  return { hospedeiro: fixture.componentInstance, tela: page.elementLocator(fixture.nativeElement) };
}

describe("EstencilOfuscadoraForm", () => {
  it("mostra as palavras preservadas que já havia", async () => {
    const { tela } = monta();

    await expect.element(tela.getByRole("textbox", { name: "Palavras preservadas" })).toHaveValue("Nome Cargo");
  });

  it("explica como escrever as palavras preservadas", async () => {
    const { tela } = monta();

    await expect.element(tela.getByText(/Separadas por espaço/)).toBeVisible();
  });

  it("entrega o que se escreve nas palavras preservadas", async () => {
    const { hospedeiro, tela } = monta();
    const preservadas = tela.getByRole("textbox", { name: "Palavras preservadas" });

    await preservadas.click();
    await userEvent.keyboard(" Lotação");

    expect(hospedeiro.complemento).toEqual({ preservadas: "Nome Cargo Lotação" });
  });

  it("mostra os itens escritos errado", async () => {
    const { tela } = monta("Nome /(abc/", { arquivo: await comTexto("Saldo Total") });

    await expect.element(tela.getByRole("alert")).toHaveTextContent("/(abc/: regex inválido");
  });

  it("mostra a prévia do ofuscado ao lado das palavras preservadas", async () => {
    const { tela } = monta("Saldo Total", { arquivo: await comTexto("Saldo Total") });

    await expect.element(tela.getByRole("region", { name: "Documento" }).getByText("Saldo Total")).toBeVisible();
  });

  it("refaz a prévia quando as palavras preservadas mudam", async () => {
    const { tela } = monta("Saldo Total", { arquivo: await comTexto("Saldo Total") });
    const documento = tela.getByRole("region", { name: "Documento" });
    await expect.element(documento.getByText("Saldo Total")).toBeVisible();

    await tela.getByRole("textbox", { name: "Palavras preservadas" }).fill("");

    await expect.element(documento.getByText("Saldo Total")).not.toBeInTheDocument();
  });

  it("mostra o original, e diz por quê, quando não consegue ofuscar o arquivo", async () => {
    const { tela } = monta("Nome", { pdf: await pdfDeTeste("o original") });

    await expect.element(tela.getByRole("alert").getByText(/^Sem prévia do ofuscado: .+/)).toBeVisible();
    await expect.element(tela.getByRole("region", { name: "Documento" }).getByText("o original")).toBeVisible();
  });
});
