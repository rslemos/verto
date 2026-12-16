import { Component } from "@angular/core";
import { input } from "@angular/core";
import { model } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import { userEvent } from "vitest/browser";
import { pdfDeTeste } from "../../../testing/pdf";
import type { Pdf } from "../pdf/pdf";
import { ApresentaFicha } from "./apresenta-ficha";
import type { Documento } from "./documento";
import type { DadosExtraidos } from "./estencil";
import type { Estencil } from "./estencil";
import type { Formulario } from "./estencil";
import type { Impedimento } from "./estencil";
import type { Ficha } from "./ficha";
import { Sessao } from "./ficha";

interface DadosExtraidosFalso extends DadosExtraidos {
  readonly estencilId: "falso";
  readonly titulo: string;
}

interface ComplementoFalso {
  readonly nota: string;
}

@Component({
  selector: "app-form-falso",
  template: `
    <h2>{{ extraido().titulo }}</h2>
    <label>Nota <input #campo [value]="complemento().nota" (input)="complemento.set({ nota: campo.value })"></label>
    <p>{{ pdf() ? "PDF de " + pdf()?.paginas + " página(s)" : "sem PDF" }}</p>
  `,
})
class FormFalso implements Formulario<DadosExtraidosFalso, ComplementoFalso> {
  readonly extraido = input.required<DadosExtraidosFalso>();
  readonly complemento = model.required<ComplementoFalso>();
  readonly pdf = input<Pdf>();
}

/** Guarda o que salvou, em vez de gravar no banco. */
class EstencilFalso implements Estencil<DadosExtraidosFalso, ComplementoFalso> {
  readonly id = "falso";
  readonly badge = { texto: "Falso" };
  readonly nome = { singular: "falso", plural: "falsos" };
  readonly salvos: { documento: Documento; extraido: DadosExtraidosFalso; complemento: ComplementoFalso }[] = [];
  readonly podeSalvar?: (extraido: DadosExtraidosFalso, complemento: ComplementoFalso) => true | Impedimento;

  /**
   * Com `exigeNota`, só salva com a nota preenchida. O impedimento cita o título do extraído.
   * O form só chega depois da `chegadaDoForm`.
   */
  constructor(exigeNota = false, private readonly chegadaDoForm = Promise.resolve()) {
    if (exigeNota)
      this.podeSalvar = ({ titulo }, { nota }) =>
        nota.trim() !== "" || { motivo: "invalido", mensagem: `${titulo}: falta a nota` };
  }

  // só para cumprir a interface Estencil: a ficha recebe o extraído pronto
  async tentaExtrair(): Promise<undefined> {
    return undefined;
  }

  complementoInicial(): ComplementoFalso {
    return { nota: "a conferir" };
  }

  async formulario() {
    await this.chegadaDoForm;
    return FormFalso;
  }

  async salva(documento: Documento, extraido: DadosExtraidosFalso, complemento: ComplementoFalso): Promise<void> {
    this.salvos.push({ documento, extraido, complemento });
  }
}

@Component({
  imports: [ApresentaFicha],
  template: `<ng-container [appFicha]="ficha()"/>`,
})
class Hospedeiro {
  readonly ficha = input.required<Ficha>();
}

/** Um documento com o PDF dado, ou sem PDF. */
function documentoFalso(pdf?: Pdf): Documento {
  return { nome: ARQUIVO.name, comoBlob: () => ARQUIVO, comoPdf: async () => pdf, jaImportado: async () => undefined };
}

const EXTRAIDO: DadosExtraidosFalso = { estencilId: "falso", confianca: 1, titulo: "Extrato de março" };
const ARQUIVO = new File(["%PDF-1.7"], "extrato.pdf", { type: "application/pdf" });

/** Apresenta a ficha num hospedeiro. O `troca` põe outra ficha no lugar dela. */
function apresenta(ficha: Ficha) {
  const fixture = TestBed.createComponent(Hospedeiro);
  fixture.componentRef.setInput("ficha", ficha);
  fixture.detectChanges();
  const troca = (outra: Ficha) => {
    fixture.componentRef.setInput("ficha", outra);
    fixture.detectChanges();
  };
  return { tela: page.elementLocator(fixture.nativeElement), troca };
}

function monta(pdf?: Pdf, exigeNota = false) {
  const estencil = new EstencilFalso(exigeNota);
  const documento = documentoFalso(pdf);
  const ficha = new Sessao(estencil).abreFicha(EXTRAIDO, documento);
  return { documento, estencil, ficha, ...apresenta(ficha) };
}

const ABRIL: DadosExtraidosFalso = { ...EXTRAIDO, titulo: "Extrato de abril" };

describe("Sessao", () => {
  it("traz o badge do estêncil", () => {
    const { ficha } = monta();

    expect(ficha.badge).toEqual({ texto: "Falso" });
  });

  it("apresenta o form do estêncil com o extraído", async () => {
    const { tela } = monta();

    await expect.element(tela.getByRole("heading", { name: "Extrato de março" })).toBeVisible();
  });

  it("abre o form com o complemento inicial do estêncil", async () => {
    const { tela } = monta();

    await expect.element(tela.getByRole("textbox", { name: "Nota" })).toHaveValue("a conferir");
  });

  it("salva o extraído com o complemento editado pelo usuário", async () => {
    const { documento, estencil, ficha, tela } = monta();
    const nota = tela.getByRole("textbox", { name: "Nota" });

    await nota.click();
    await userEvent.keyboard(" amanhã");
    await ficha.salva();

    expect(estencil.salvos).toEqual([
      { documento, extraido: EXTRAIDO, complemento: { nota: "a conferir amanhã" } },
    ]);
  });

  it("salva o complemento inicial quando o usuário não mexe no form", async () => {
    const { documento, estencil, ficha } = monta();

    await ficha.salva();

    expect(estencil.salvos).toEqual([{ documento, extraido: EXTRAIDO, complemento: { nota: "a conferir" } }]);
  });

  it("abre a próxima ficha do estêncil com o último complemento salvo", async () => {
    const sessao = new Sessao(new EstencilFalso());
    const primeira = sessao.abreFicha(EXTRAIDO, documentoFalso());
    const { tela, troca } = apresenta(primeira);
    await tela.getByRole("textbox", { name: "Nota" }).fill("conferida");
    await primeira.salva();

    troca(sessao.abreFicha(ABRIL, documentoFalso()));

    await expect.element(tela.getByRole("heading", { name: "Extrato de abril" })).toBeVisible();
    await expect.element(tela.getByRole("textbox", { name: "Nota" })).toHaveValue("conferida");
  });

  it("abre a próxima ficha com o complemento inicial quando o usuário não salva a anterior", async () => {
    const sessao = new Sessao(new EstencilFalso());
    const { tela, troca } = apresenta(sessao.abreFicha(EXTRAIDO, documentoFalso()));
    await tela.getByRole("textbox", { name: "Nota" }).fill("conferida");

    troca(sessao.abreFicha(ABRIL, documentoFalso()));

    await expect.element(tela.getByRole("heading", { name: "Extrato de abril" })).toBeVisible();
    await expect.element(tela.getByRole("textbox", { name: "Nota" })).toHaveValue("a conferir");
  });

  it("pode salvar quando o estêncil não barra o salvar", async () => {
    const { ficha, tela } = monta();

    await tela.getByRole("textbox", { name: "Nota" }).clear();

    expect(ficha.podeSalvar()).toBe(true);
  });

  it("deixa o estêncil barrar o salvar pelo extraído e pelo complemento editado", async () => {
    const { ficha, tela } = monta(undefined, true);
    expect(ficha.podeSalvar()).toBe(true);

    await tela.getByRole("textbox", { name: "Nota" }).clear();

    expect(ficha.podeSalvar()).toEqual({ motivo: "invalido", mensagem: "Extrato de março: falta a nota" });
  });

  it("entrega ao form o PDF do documento", async () => {
    const { tela } = monta(await pdfDeTeste());

    await expect.element(tela.getByText("PDF de 1 página(s)")).toBeVisible();
  });

  it("avisa o form quando o arquivo não é PDF", async () => {
    const { tela } = monta();

    await expect.element(tela.getByText("sem PDF")).toBeVisible();
  });
});

describe("ApresentaFicha", () => {
  it("descarta o form da ficha anterior quando ele chega depois da ficha nova", async () => {
    let soltaForm = () => {};
    const chegadaDoForm = new Promise<void>(resolve => (soltaForm = resolve));
    const extraido = { ...EXTRAIDO, titulo: "Extrato de fevereiro" };
    const anterior = new Sessao(new EstencilFalso(false, chegadaDoForm)).abreFicha(extraido, documentoFalso());
    let apresentacaoAnterior: Promise<void> | undefined;
    const fixture = TestBed.createComponent(Hospedeiro);
    fixture.componentRef.setInput("ficha", {
      ...anterior,
      apresenta: (lugar, descarte) => (apresentacaoAnterior = anterior.apresenta(lugar, descarte)),
    } satisfies Ficha);
    fixture.detectChanges();
    const tela = page.elementLocator(fixture.nativeElement);

    fixture.componentRef.setInput("ficha", new Sessao(new EstencilFalso()).abreFicha(EXTRAIDO, documentoFalso()));
    fixture.detectChanges();
    await expect.element(tela.getByRole("heading", { name: "Extrato de março" })).toBeVisible();
    soltaForm();
    await apresentacaoAnterior;
    await fixture.whenStable();

    expect(tela.getByRole("heading").elements().map(titulo => titulo.textContent)).toEqual(["Extrato de março"]);
  });
});
