import { Component } from "@angular/core";
import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { PDFDocument } from "pdf-lib";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import { userEvent } from "vitest/browser";
import { abre } from "./pdf";
import type { Pdf } from "./pdf";
import type { Texto } from "./pdf";
import { VisualizadorPdf } from "./visualizador";

async function pdfDeDuasPaginas(titulo = ""): Promise<Pdf> {
  const doc = await PDFDocument.create();
  doc.addPage().drawText(`${titulo}primeira página`, { x: 50, y: 700 });
  doc.addPage().drawText(`${titulo}segunda página`, { x: 50, y: 700 });
  const pdf = await abre(await doc.save());
  if (!pdf) throw new Error("o pdf-lib não gerou um PDF");
  return pdf;
}

// como a confirmação usa o visualizador: numa coluna de altura definida
@Component({
  imports: [VisualizadorPdf],
  template: `
    @if (pdf(); as pdf) {
      <app-visualizador-pdf [pdf]="pdf" [regioes]="regioes()" [(apontado)]="apontado"
        style="height: 800px" [style.width.px]="largura()"/>
    }
  `,
})
class Hospedeiro {
  readonly pdf = signal<Pdf | undefined>(undefined);
  readonly largura = signal(600);
  readonly apontado = signal<Texto | undefined>(undefined);
  readonly regioes = signal<readonly Texto[]>([]);
}

const abertos: Pdf[] = [];

afterEach(async () => {
  await Promise.all(abertos.splice(0).map(pdf => pdf.fecha()));
});

async function monta() {
  const pdf = await pdfDeDuasPaginas();
  abertos.push(pdf);
  const fixture = TestBed.createComponent(Hospedeiro);
  fixture.componentInstance.pdf.set(pdf);
  fixture.detectChanges();
  return { tela: page.elementLocator(fixture.nativeElement), hospedeiro: fixture.componentInstance, pdf };
}

/** O trecho do PDF com o texto dado, como o estêncil o leria. */
async function trecho(pdf: Pdf, pagina: number, texto: string): Promise<Texto> {
  const achado = (await pdf.textos(pagina)).find(t => t.texto === texto);
  if (!achado) throw new Error(`sem "${texto}" na página ${pagina}`);
  return achado;
}

/** Se o centro de um elemento cai dentro do outro. */
function centroDentro(dentro: Element, fora: Element): boolean {
  const a = dentro.getBoundingClientRect();
  const b = fora.getBoundingClientRect();
  const x = a.left + a.width / 2;
  const y = a.top + a.height / 2;
  return b.left <= x && x <= b.right && b.top <= y && y <= b.bottom;
}

function escala(texto: string | null): number {
  const numero = Number(texto?.replace("%", ""));
  if (Number.isNaN(numero)) throw new Error(`escala ilegível: ${texto}`);
  return numero;
}

describe("VisualizadorPdf", () => {
  it("mostra o texto do PDF", async () => {
    const { tela } = await monta();

    await expect.element(tela.getByText("primeira página")).toBeInTheDocument();
  });

  it("diz em que página se está e quantas o PDF tem", async () => {
    const { tela } = await monta();

    await expect.element(tela.getByRole("spinbutton", { name: "Página" })).toHaveValue(1);
    await expect.element(tela.getByText("de 2")).toBeVisible();
  });

  it("aumenta e diminui a escala", async () => {
    const { tela } = await monta();
    const atual = tela.getByText(/^\d+%$/);
    await expect.element(tela.getByText("primeira página")).toBeInTheDocument();
    const inicial = escala(atual.element().textContent);

    await tela.getByRole("button", { name: "Aumentar" }).click();
    await expect.poll(() => escala(atual.element().textContent)).toBeGreaterThan(inicial);

    await tela.getByRole("button", { name: "Diminuir" }).click();
    await tela.getByRole("button", { name: "Diminuir" }).click();
    await expect.poll(() => escala(atual.element().textContent)).toBeLessThan(inicial);
  });

  it("volta a ajustar o PDF à largura", async () => {
    const { tela } = await monta();
    const atual = tela.getByText(/^\d+%$/);
    await expect.element(tela.getByText("primeira página")).toBeInTheDocument();
    const ajustada = escala(atual.element().textContent);
    await tela.getByRole("button", { name: "Aumentar" }).click();
    await expect.poll(() => escala(atual.element().textContent)).toBeGreaterThan(ajustada);

    await tela.getByRole("button", { name: "Ajustar à largura" }).click();

    await expect.poll(() => escala(atual.element().textContent)).toBe(ajustada);
  });

  it("ajusta o PDF à página: a página inteira cabe à vista", async () => {
    const { tela } = await monta();
    const atual = tela.getByText(/^\d+%$/);
    await expect.element(tela.getByText("primeira página")).toBeInTheDocument();
    const aLargura = escala(atual.element().textContent);

    await tela.getByRole("button", { name: "Ajustar à página" }).click();

    // o PDF de teste é mais alto que largo, e o espaço também: a página inteira pede uma escala menor
    await expect.poll(() => escala(atual.element().textContent)).toBeLessThan(aLargura);
  });

  it("ajusta de novo à largura quando o espaço cresce", async () => {
    const { tela, hospedeiro } = await monta();
    const atual = tela.getByText(/^\d+%$/);
    await expect.element(tela.getByText("primeira página")).toBeInTheDocument();
    const ajustada = escala(atual.element().textContent);

    hospedeiro.largura.set(1200);

    await expect.poll(() => escala(atual.element().textContent)).toBeGreaterThan(ajustada * 1.9);
  });

  it("mantém a página inteira à vista quando o espaço diminui", async () => {
    const { tela, hospedeiro } = await monta();
    const atual = tela.getByText(/^\d+%$/);
    await expect.element(tela.getByText("primeira página")).toBeInTheDocument();
    const aLargura = escala(atual.element().textContent);
    await tela.getByRole("button", { name: "Ajustar à página" }).click();
    await expect.poll(() => escala(atual.element().textContent)).toBeLessThan(aLargura);
    const inteira = escala(atual.element().textContent);

    hospedeiro.largura.set(300);

    await expect.poll(() => escala(atual.element().textContent)).toBeLessThan(inteira);
  });

  it("mantém o zoom do usuário proporcional ao espaço", async () => {
    const { tela, hospedeiro } = await monta();
    const atual = tela.getByText(/^\d+%$/);
    await expect.element(tela.getByText("primeira página")).toBeInTheDocument();
    const ajustada = escala(atual.element().textContent);
    await tela.getByRole("button", { name: "Aumentar" }).click();
    await expect.poll(() => escala(atual.element().textContent)).toBeGreaterThan(ajustada);
    const ampliada = escala(atual.element().textContent);

    hospedeiro.largura.set(1200);

    await expect.poll(() => escala(atual.element().textContent)).toBeGreaterThanOrEqual(ampliada * 2 - 1);
    expect(escala(atual.element().textContent)).toBeLessThanOrEqual(ampliada * 2 + 1);
  });

  it("aumenta e diminui a escala com Ctrl+roda", async () => {
    const { tela } = await monta();
    const atual = tela.getByText(/^\d+%$/);
    const texto = tela.getByText("primeira página");
    await expect.element(texto).toBeInTheDocument();
    const inicial = escala(atual.element().textContent);

    roda(texto.element(), { deltaY: -100, ctrlKey: true });
    await expect.poll(() => escala(atual.element().textContent)).toBeGreaterThan(inicial);

    roda(texto.element(), { deltaY: 100, ctrlKey: true });
    roda(texto.element(), { deltaY: 100, ctrlKey: true });
    await expect.poll(() => escala(atual.element().textContent)).toBeLessThan(inicial);
  });

  it("deixa a roda sem Ctrl só rolar o PDF", async () => {
    const { tela } = await monta();
    const atual = tela.getByText(/^\d+%$/);
    const texto = tela.getByText("primeira página");
    await expect.element(texto).toBeInTheDocument();
    const inicial = escala(atual.element().textContent);

    const evento = roda(texto.element(), { deltaY: -100, ctrlKey: false });

    expect(evento.defaultPrevented).toBe(false);
    await expect.element(tela.getByText("segunda página")).toBeInTheDocument();
    expect(escala(atual.element().textContent)).toBe(inicial);
  });

  it("mantém a escala e a página quando o PDF muda", async () => {
    const { tela, hospedeiro } = await monta();
    const atual = tela.getByText(/^\d+%$/);
    const pagina = tela.getByRole("spinbutton", { name: "Página" });
    await expect.element(tela.getByText("de 2")).toBeVisible();
    await tela.getByRole("button", { name: "Aumentar" }).click();
    await tela.getByRole("button", { name: "Próxima página" }).click();
    await expect.element(pagina).toHaveValue(2);
    const ampliada = escala(atual.element().textContent);

    const outro = await pdfDeDuasPaginas("outra ");
    abertos.push(outro);
    hospedeiro.pdf.set(outro);

    await expect.element(tela.getByText("outra segunda página")).toBeInTheDocument();
    expect(escala(atual.element().textContent)).toBe(ampliada);
    await expect.element(pagina).toHaveValue(2);
  });

  it("vai para a próxima página e volta", async () => {
    const { tela } = await monta();
    const pagina = tela.getByRole("spinbutton", { name: "Página" });
    await expect.element(tela.getByText("de 2")).toBeVisible();

    await tela.getByRole("button", { name: "Próxima página" }).click();
    await expect.element(pagina).toHaveValue(2);
    await expect.element(tela.getByRole("button", { name: "Próxima página" })).toBeDisabled();

    await tela.getByRole("button", { name: "Página anterior" }).click();
    await expect.element(pagina).toHaveValue(1);
    await expect.element(tela.getByRole("button", { name: "Página anterior" })).toBeDisabled();
  });

  it("destaca o trecho apontado", async () => {
    const { tela, hospedeiro, pdf } = await monta();
    const texto = tela.getByText("primeira página");
    await expect.element(texto).toBeInTheDocument();
    await expect.element(tela.getByRole("mark")).not.toBeInTheDocument();

    hospedeiro.apontado.set(await trecho(pdf, 1, "primeira página"));

    await expect.element(tela.getByRole("mark")).toBeInTheDocument();
    expect(centroDentro(texto.element(), tela.getByRole("mark").element())).toBe(true);
  });

  it("mantém o destaque sobre o trecho quando a escala muda", async () => {
    const { tela, hospedeiro, pdf } = await monta();
    const texto = tela.getByText("primeira página");
    await expect.element(texto).toBeInTheDocument();
    hospedeiro.apontado.set(await trecho(pdf, 1, "primeira página"));
    const destaque = tela.getByRole("mark");
    await expect.element(destaque).toBeInTheDocument();
    const antes = destaque.element().getBoundingClientRect().width;

    await tela.getByRole("button", { name: "Aumentar" }).click();

    await expect.poll(() => destaque.element().getBoundingClientRect().width).toBeGreaterThan(antes);
    await expect.poll(() => centroDentro(texto.element(), destaque.element())).toBe(true);
  });

  it("rola o PDF até o trecho apontado", async () => {
    const { tela, hospedeiro, pdf } = await monta();
    await expect.element(tela.getByText("primeira página")).toBeInTheDocument();

    hospedeiro.apontado.set(await trecho(pdf, 2, "segunda página"));

    await expect.element(tela.getByRole("mark")).toBeInViewport();
    await expect.element(tela.getByText("segunda página")).toBeInViewport();
  });

  it("rola o PDF quando o apontado passa direto de um trecho a outro", async () => {
    const { tela, hospedeiro, pdf } = await monta();
    await expect.element(tela.getByText("primeira página")).toBeInTheDocument();
    hospedeiro.apontado.set(await trecho(pdf, 1, "primeira página"));
    await expect.element(tela.getByRole("mark")).toBeInViewport();

    hospedeiro.apontado.set(await trecho(pdf, 2, "segunda página"));

    await expect.element(tela.getByText("segunda página")).toBeInViewport();
  });

  it("aponta a região sob o mouse, e deixa de apontar quando o mouse sai do PDF", async () => {
    const { tela, hospedeiro, pdf } = await monta();
    const texto = tela.getByText("primeira página");
    await expect.element(texto).toBeInTheDocument();
    const regiao = await trecho(pdf, 1, "primeira página");
    hospedeiro.regioes.set([regiao]);

    await texto.hover();
    await expect.poll(() => hospedeiro.apontado()).toBe(regiao);
    await expect.element(tela.getByRole("mark")).toBeInTheDocument();

    await tela.getByRole("button", { name: "Aumentar" }).hover();
    await expect.poll(() => hospedeiro.apontado()).toBeUndefined();
  });

  it("não aponta nada fora das regiões", async () => {
    const { tela, hospedeiro, pdf } = await monta();
    const texto = tela.getByText("primeira página");
    await expect.element(texto).toBeInTheDocument();
    hospedeiro.regioes.set([await trecho(pdf, 1, "primeira página")]);
    await texto.hover();
    await expect.poll(() => hospedeiro.apontado()).toBeDefined();

    // o centro do visualizador: a página, longe do texto
    await tela.getByRole("region", { name: "Documento" }).hover();

    await expect.poll(() => hospedeiro.apontado()).toBeUndefined();
  });

  it("tira o destaque quando nada está apontado", async () => {
    const { tela, hospedeiro, pdf } = await monta();
    await expect.element(tela.getByText("primeira página")).toBeInTheDocument();
    hospedeiro.apontado.set(await trecho(pdf, 1, "primeira página"));
    await expect.element(tela.getByRole("mark")).toBeInTheDocument();

    hospedeiro.apontado.set(undefined);

    await expect.element(tela.getByRole("mark")).not.toBeInTheDocument();
  });

  it("vai para a página digitada", async () => {
    const { tela } = await monta();
    const pagina = tela.getByRole("spinbutton", { name: "Página" });
    await expect.element(tela.getByText("de 2")).toBeVisible();

    await pagina.fill("2");
    await userEvent.keyboard("{Enter}");

    await expect.element(tela.getByRole("button", { name: "Próxima página" })).toBeDisabled();
  });
});

/** A roda do mouse sobre o elemento. O vitest não tem roda com Ctrl: o evento é disparado à mão. */
function roda(elemento: Element, opcoes: { deltaY: number; ctrlKey: boolean }): WheelEvent {
  const caixa = elemento.getBoundingClientRect();
  const evento = new WheelEvent("wheel", {
    ...opcoes,
    clientX: caixa.left + 1,
    clientY: caixa.top + 1,
    bubbles: true,
    cancelable: true,
  });
  elemento.dispatchEvent(evento);
  return evento;
}
