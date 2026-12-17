import { Component } from "@angular/core";
import { inject } from "@angular/core";
import { input } from "@angular/core";
import { model } from "@angular/core";
import { provideLocationMocks } from "@angular/common/testing";
import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { RouterTestingHarness } from "@angular/router/testing";
import { PDFDocument } from "pdf-lib";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Locator } from "vitest/browser";
import { page } from "vitest/browser";
import { userEvent } from "vitest/browser";
import type { DbBeginResult } from "../../../electron/api";
import type { DbEndResult } from "../../../electron/api";
import type { DbResult } from "../../../electron/api";
import type { DbValue } from "../../../electron/api";
import type { ElectronApi } from "../../../electron/api";
import { JanelasFalsas } from "../../../testing/janelas";
import { rotas } from "../app.routes";
import type { TxId } from "../../../electron/api";
import { Database } from "../database";
import { Janelas } from "../util/janelas";
import { Download } from "../download";
import { gravaArquivo } from "../estencil/arquivo";
import { inedito } from "../estencil/arquivo";
import type { Documento } from "../estencil/documento";
import { ESTENCEIS } from "../estencil/estenceis";
import type { DadosExtraidos } from "../estencil/estencil";
import type { Estencil } from "../estencil/estencil";
import type { Formulario } from "../estencil/estencil";
import type { Impedimento } from "../estencil/estencil";
import type { Pdf } from "../pdf/pdf";

interface Instrucao {
  readonly sql: string;
  readonly params: readonly DbValue[];
}

/**
 * O banco do outro lado do IPC. Guarda as instruções de cada transação confirmada.
 * A transação desfeita não deixa nada.
 * O SELECT procura, pelo hash, o arquivo gravado nas transações confirmadas.
 * As outras instruções devolvem uma linha com id 1, como o INSERT ... RETURNING id do arquivo.
 * O teste pode segurar a confirmação das transações, para ver a tela enquanto o banco trabalha.
 * O teste pode também mandar o banco recusar o arquivo de um nome dado.
 */
class BancoFalso implements ElectronApi {
  readonly banco = "verto_test";
  readonly confirmadas: (readonly Instrucao[])[] = [];
  private readonly abertas = new Map<TxId, Instrucao[]>();
  private ultima = 0;
  private permitidas = Number.POSITIVE_INFINITY;
  private readonly seguradas: (() => void)[] = [];
  /** O nome do arquivo que o banco recusa gravar. */
  recusado: string | undefined;

  /** Daqui em diante, só as próximas `n` transações se confirmam; as outras esperam o próximo `permite`. */
  permite(n: number): void {
    this.permitidas = n;
    while (this.permitidas > 0 && this.seguradas.length > 0) {
      this.permitidas--;
      this.seguradas.shift()?.();
    }
  }

  async "db:begin"(): Promise<DbBeginResult> {
    const tx = `tx${++this.ultima}`;
    this.abertas.set(tx, []);
    return { ok: true, tx };
  }

  async "db:query"(sql: string, params: readonly DbValue[], tx: TxId | null): Promise<DbResult> {
    if (sql.startsWith("INSERT INTO arquivo ") && params[0] === this.recusado)
      return { ok: false, error: { message: "o banco recusou o arquivo" } };
    if (tx !== null) this.abertas.get(tx)?.push({ sql, params });
    if (sql.startsWith("SELECT")) {
      const rows = this.arquivosGravados(params[0]);
      return { ok: true, rows, rowCount: rows.length };
    }
    return { ok: true, rows: [{ id: 1 }], rowCount: 1 };
  }

  /** O INSERT em arquivo leva o estêncil e o hash nos dois últimos parâmetros. */
  private arquivosGravados(sha256: DbValue | undefined) {
    return this.confirmadas.flat()
      .filter(({ sql, params }) => sql.startsWith("INSERT INTO arquivo ") && params[4] === sha256)
      .map(({ params }) => ({ criado_em: new Date(), estencil: params[3] }));
  }

  async "db:end"(tx: TxId, acao: "commit" | "rollback"): Promise<DbEndResult> {
    if (this.permitidas > 0) this.permitidas--;
    else await new Promise<void>(solta => this.seguradas.push(solta));
    const instrucoes = this.abertas.get(tx);
    this.abertas.delete(tx);
    if (acao === "commit" && instrucoes) this.confirmadas.push(instrucoes);
    return { ok: true };
  }
}

/** O download do outro lado da fronteira: guarda o que seria baixado. */
class DownloadFalso implements Download {
  readonly baixados: { readonly dados: Blob; readonly nome: string }[] = [];

  baixa(dados: Blob, nome: string): void {
    this.baixados.push({ dados, nome });
  }
}

interface DadosExtraidosFalso extends DadosExtraidos {
  readonly estencilId: "falso";
  readonly legivel: boolean;
}

interface ComplementoFalso {
  readonly nota: string;
}

@Component({
  selector: "app-form-falso",
  template: `<label>Nota <input #campo [value]="complemento().nota" (input)="complemento.set({ nota: campo.value })"></label>`,
})
class FormFalso implements Formulario<DadosExtraidosFalso, ComplementoFalso> {
  readonly extraido = input.required<DadosExtraidosFalso>();
  readonly complemento = model.required<ComplementoFalso>();
  readonly pdf = input<Pdf>();
}

/**
 * Um estêncil ao lado do zero: reconhece o arquivo com a extensão .falso, e grava a nota do usuário.
 * Ele recusa salvar o arquivo já importado, e o arquivo com o texto "ilegível".
 * Ele não consegue ler o arquivo com o texto "corrompido".
 */
class EstencilFalso implements Estencil<DadosExtraidosFalso, ComplementoFalso> {
  readonly id = "falso";
  readonly badge = { texto: "Falso" };
  readonly nome = { singular: "falso", plural: "falsos" };
  private readonly db = inject(Database);

  async tentaExtrair(documento: Documento): Promise<DadosExtraidosFalso | undefined> {
    if (!documento.nome.endsWith(".falso")) return undefined;
    if ((await documento.comoBlob().text()).includes("corrompido")) throw new Error("arquivo corrompido");
    const legivel = !(await documento.comoBlob().text()).includes("ilegível");
    const importado = await documento.jaImportado();
    return { estencilId: "falso", confianca: 1, legivel, ...(importado && { importado }) };
  }

  podeSalvar(extraido: DadosExtraidosFalso): true | Impedimento {
    const novo = inedito(extraido);
    if (novo !== true) return novo;
    return extraido.legivel || { motivo: "invalido", mensagem: "Fatura ilegível" };
  }

  complementoInicial(): ComplementoFalso {
    return { nota: "" };
  }

  async formulario() {
    return FormFalso;
  }

  async salva(documento: Documento, extraido: DadosExtraidosFalso, { nota }: ComplementoFalso): Promise<void> {
    await this.db.transaction(async tx => {
      const id = await gravaArquivo(tx, documento, extraido.estencilId);
      await tx.execute("INSERT INTO estencil_falso (arquivo_id, nota) VALUES ($1, $2)", [id, nota]);
    });
  }
}

let banco: BancoFalso;
let download: DownloadFalso;

beforeEach(() => {
  banco = new BancoFalso();
  window.api = banco;
  download = new DownloadFalso();
  localStorage.clear();
  TestBed.configureTestingModule({
    providers: [
      { provide: Download, useValue: download },
      { provide: ESTENCEIS, useFactory: () => [new EstencilFalso()] },
      provideRouter(rotas),
      { provide: Janelas, useClass: JanelasFalsas },
      provideLocationMocks(),
    ],
  });
});

/**
 * Monta o app na janela inicial. A importação abre com os arquivos escolhidos ali, como o usuário faz, na mesma
 * janela: as janelas falsas são uma só. Ao fim do lote, a janela da importação fecha, e a inicial volta.
 */
async function monta() {
  const harness = await RouterTestingHarness.create("/");
  const tela = page.elementLocator(harness.fixture.nativeElement);
  // a janela de escolha de arquivo é do sistema: o arquivo escolhido chega pelo campo escondido que ela preenche.
  // A janela inicial nasce de novo ao fim de cada lote, e o campo com ela.
  const seletor = () => {
    const campo = tela.element().querySelector("input[type=file]");
    if (!(campo instanceof HTMLInputElement)) throw new Error("a janela inicial não mostra o campo de arquivo");
    return page.elementLocator(campo);
  };
  return { harness, tela, seletor, janelas: TestBed.inject(Janelas) as JanelasFalsas };
}

const NOTA = new File(["só texto"], "nota.txt", { type: "text/plain" });

// arquivos de texto, que só o estêncil zero lê; com o mesmo texto, seriam o mesmo arquivo
const JANEIRO = new File(["saldo de janeiro"], "janeiro.txt", { type: "text/plain" });
const FEVEREIRO = new File(["saldo de fevereiro"], "fevereiro.txt", { type: "text/plain" });
const MARCO = new File(["saldo de março"], "marco.txt", { type: "text/plain" });
// arquivos do estêncil falso
const FATURA_JANEIRO = new File(["fatura de janeiro"], "janeiro.falso");
const FATURA_FEVEREIRO = new File(["fatura de fevereiro"], "fevereiro.falso");
const FATURA_MARCO = new File(["fatura de março"], "marco.falso");
const FATURA_ILEGIVEL = new File(["fatura ilegível"], "abril.falso");
const FATURA_CORROMPIDA = new File(["arquivo corrompido"], "maio.falso");
// o mesmo conteúdo, com outro nome: o arquivo já importado
const COPIA_DE_FEVEREIRO = new File([FATURA_FEVEREIRO], "copia de fevereiro.falso");
const COPIA_DE_MARCO = new File([FATURA_MARCO], "copia de marco.falso");

/** A nota de cada arquivo gravado pelo estêncil falso, na ordem da gravação. */
function notasGravadas(): DbValue[] {
  return banco.confirmadas.flat()
    .filter(({ sql }) => sql.startsWith("INSERT INTO estencil_falso "))
    .map(({ params }) => params[1] ?? null);
}

/** O nome de cada arquivo gravado, na ordem da gravação. */
function nomesGravados(): DbValue[] {
  return banco.confirmadas.flat()
    .filter(({ sql }) => sql.startsWith("INSERT INTO arquivo "))
    .map(({ params }) => params[0] ?? null);
}

/** Um PDF de uma página em branco: o teste da importação confere o caminho, não a ofuscação. */
async function emBranco(nome = "branco.pdf"): Promise<File> {
  const doc = await PDFDocument.create();
  doc.addPage();
  return new File([new Uint8Array(await doc.save())], nome, { type: "application/pdf" });
}

/** O texto de cada elemento, com os espaços juntados, e com um espaço entre as partes de cada linha. */
function textos(elementos: Locator): string[] {
  return elementos.elements().map(elemento =>
    Array.from(elemento.children.length > 0 ? elemento.children : [elemento], parte => parte.textContent.trim())
      .join(" "));
}

// o arrasto vem de outro programa (o gerenciador de arquivos), fora do alcance do navegador: é a fronteira simulada
function arrasta(tipo: "dragenter" | "drop", ...arquivos: File[]): void {
  const dataTransfer = new DataTransfer();
  for (const arquivo of arquivos) dataTransfer.items.add(arquivo);
  document.body.dispatchEvent(new DragEvent(tipo, { bubbles: true, cancelable: true, dataTransfer }));
}

/** Importa o arquivo sozinho, antes do lote do teste. */
async function importaAntes(tela: Locator, seletor: () => Locator, arquivo: File): Promise<void> {
  await userEvent.upload(seletor(), arquivo);
  await tela.getByRole("button", { name: "Importar" }).click();
  await expect.element(tela.getByRole("button", { name: "Importar…" })).toBeVisible();
}

/** Escolhe no menu do selo o que fazer com o arquivo. */
async function escolhe(tela: Locator, acao: string): Promise<void> {
  await tela.getByRole("button", { name: /: o que fazer com o arquivo$/ }).click();
  await page.getByRole("menuitemradio", { name: acao }).click();
}

describe("Importacao", () => {
  it("abre a importação numa janela nova", async () => {
    const { tela, seletor, janelas } = await monta();

    await userEvent.upload(seletor(), NOTA);

    await expect.element(tela.getByText("nota.txt")).toBeVisible();
    expect(janelas.abertas).toEqual([expect.stringMatching(/^\/importacao\?entrega=.+$/)]);
  });

  it("mostra no título da janela o progresso do lote", async () => {
    const { tela, seletor } = await monta();

    await userEvent.upload(seletor(), [JANEIRO, FEVEREIRO]);
    await expect.element(tela.getByText("janeiro.txt")).toBeVisible();
    await expect.poll(() => document.title).toBe("Importação: 1 de 2");
    await tela.getByRole("button", { name: "Importar" }).click();

    await expect.poll(() => document.title).toBe("Importação: 2 de 2");
  });

  it("põe no fim da fila os arquivos soltos na janela durante o lote", async () => {
    const { tela, seletor } = await monta();
    await userEvent.upload(seletor(), JANEIRO);
    await expect.element(tela.getByText("janeiro.txt")).toBeVisible();

    arrasta("dragenter", FEVEREIRO, MARCO);
    await expect.element(tela.getByRole("status").getByText("Entram depois do 1º")).toBeVisible();
    arrasta("drop", FEVEREIRO, MARCO);

    await expect.element(tela.getByText("1 de 3")).toBeVisible();
    await tela.getByRole("button", { name: "Importar" }).click();
    await expect.element(tela.getByText("fevereiro.txt")).toBeVisible();
    await tela.getByRole("button", { name: "Importar" }).click();
    await expect.element(tela.getByText("marco.txt")).toBeVisible();
    await tela.getByRole("button", { name: "Importar" }).click();
    await expect.element(tela.getByRole("dialog", { name: "Fim do lote" })).toBeVisible();
    expect(nomesGravados()).toEqual(["janeiro.txt", "fevereiro.txt", "marco.txt"]);
  });

  it("fecha a janela ao confirmar o lote de um arquivo só", async () => {
    const { tela, seletor, janelas } = await monta();

    await importaAntes(tela, seletor, NOTA);

    expect(janelas.fechadas).toBe(1);
  });

  it("fecha a janela no OK do resumo", async () => {
    const { tela, seletor, janelas } = await monta();
    await userEvent.upload(seletor(), [JANEIRO, FEVEREIRO]);
    await tela.getByRole("button", { name: "Pular" }).click();
    await expect.element(tela.getByText("fevereiro.txt")).toBeVisible();
    await tela.getByRole("button", { name: "Pular" }).click();
    expect(janelas.fechadas).toBe(0);

    await tela.getByRole("button", { name: "OK" }).click();

    expect(janelas.fechadas).toBe(1);
  });

  it("volta à janela inicial quando abre sem entrega", async () => {
    const { harness, tela } = await monta();

    await harness.navigateByUrl("/importacao");

    await expect.element(tela.getByRole("button", { name: "Importar…" })).toBeVisible();
  });

  it("grava o arquivo não reconhecido com a observação do usuário", async () => {
    const { tela, seletor } = await monta();

    await userEvent.upload(seletor(), NOTA);
    await expect.element(tela.getByText("Não reconhecido")).toBeVisible();
    await tela.getByRole("textbox", { name: "Observação" }).fill("conferir o saldo");
    await tela.getByRole("button", { name: "Importar" }).click();

    await expect.element(tela.getByRole("button", { name: "Importar…" })).toBeVisible();
    expect(banco.confirmadas).toHaveLength(1);
    expect(banco.confirmadas[0]).toContainEqual({
      sql: "INSERT INTO estencil_zero (arquivo_id, observacao) VALUES ($1, $2)",
      params: [1, "conferir o saldo"],
    });
  });

  it("não deixa gravar de novo o arquivo já importado, e diz quando foi importado", async () => {
    const { tela, seletor } = await monta();
    await userEvent.upload(seletor(), NOTA);
    await tela.getByRole("button", { name: "Importar" }).click();
    await expect.element(tela.getByRole("button", { name: "Importar…" })).toBeVisible();

    await userEvent.upload(seletor(), new File([NOTA], "copia da nota.txt", { type: "text/plain" }));

    await expect.element(tela.getByText(/^Arquivo já importado em .+,\ncomo arquivo não reconhecido\.$/)).toBeVisible();
    await expect.element(tela.getByRole("button", { name: "Importar" })).toBeDisabled();
    await tela.getByRole("button", { name: "Cancelar" }).click();
    await expect.element(tela.getByRole("button", { name: "Importar…" })).toBeVisible();
    expect(banco.confirmadas).toHaveLength(1);
  });

  it("volta à janela inicial sem gravar nada quando o usuário cancela", async () => {
    const { tela, seletor } = await monta();

    await userEvent.upload(seletor(), NOTA);
    await expect.element(tela.getByText("Não reconhecido")).toBeVisible();
    await tela.getByRole("button", { name: "Cancelar" }).click();

    await expect.element(tela.getByRole("button", { name: "Importar…" })).toBeVisible();
    expect(banco.confirmadas).toHaveLength(0);
  });

  it("apresenta os arquivos recebidos juntos um por vez, na ordem em que chegaram", async () => {
    const { tela, seletor } = await monta();

    await userEvent.upload(seletor(), [JANEIRO, FEVEREIRO]);
    await expect.element(tela.getByText("janeiro.txt")).toBeVisible();
    await tela.getByRole("textbox", { name: "Observação" }).fill("primeiro");
    await tela.getByRole("button", { name: "Importar" }).click();
    await expect.element(tela.getByText("fevereiro.txt")).toBeVisible();
    await tela.getByRole("textbox", { name: "Observação" }).fill("segundo");
    await tela.getByRole("button", { name: "Importar" }).click();

    await expect.element(tela.getByRole("dialog", { name: "Fim do lote" })).toBeVisible();
    expect(nomesGravados()).toEqual(["janeiro.txt", "fevereiro.txt"]);
    const observacoes = banco.confirmadas.flat()
      .filter(({ sql }) => sql.startsWith("INSERT INTO estencil_zero "))
      .map(({ params }) => params[1]);
    expect(observacoes).toEqual(["primeiro", "segundo"]);
  });

  it("pula o arquivo quando o usuário pede, e segue com o próximo", async () => {
    const { tela, seletor } = await monta();

    await userEvent.upload(seletor(), [JANEIRO, FEVEREIRO]);
    await expect.element(tela.getByText("janeiro.txt")).toBeVisible();
    await tela.getByRole("button", { name: "Pular" }).click();
    await expect.element(tela.getByText("fevereiro.txt")).toBeVisible();
    await tela.getByRole("button", { name: "Importar" }).click();

    await expect.element(tela.getByRole("dialog", { name: "Fim do lote" })).toBeVisible();
    expect(nomesGravados()).toEqual(["fevereiro.txt"]);
  });

  it("interrompe o processo: os arquivos já gravados ficam, e o arquivo da tela e os seguintes ficam de fora", async () => {
    const { tela, seletor } = await monta();

    await userEvent.upload(seletor(), [JANEIRO, FEVEREIRO, MARCO]);
    await expect.element(tela.getByText("janeiro.txt")).toBeVisible();
    await tela.getByRole("button", { name: "Importar" }).click();
    await expect.element(tela.getByText("fevereiro.txt")).toBeVisible();
    await tela.getByRole("button", { name: "Mais opções" }).click();
    await page.getByRole("menuitem", { name: "Interromper o processo" }).click();

    const resumo = tela.getByRole("dialog", { name: "Fim do lote" });
    await expect.element(resumo.getByText("1 importado")).toBeVisible();
    await expect.element(resumo.getByText("Processo interrompido")).toBeVisible();
    await expect.element(resumo.getByRole("list", { name: "Não processados" })).toBeVisible();
    expect(textos(resumo.getByRole("list", { name: "Não processados" }).getByRole("listitem")))
      .toEqual(["fevereiro.txt", "marco.txt"]);
    expect(nomesGravados()).toEqual(["janeiro.txt"]);
  });

  it("abre o próximo arquivo de cada estêncil com o último complemento salvo para aquele estêncil", async () => {
    const { tela, seletor } = await monta();
    const nota = tela.getByRole("textbox", { name: "Nota" });
    const observacao = tela.getByRole("textbox", { name: "Observação" });

    await userEvent.upload(seletor(), [FATURA_JANEIRO, JANEIRO, FATURA_FEVEREIRO, FEVEREIRO]);
    await expect.element(tela.getByText("janeiro.falso")).toBeVisible();
    await nota.fill("da fatura");
    await tela.getByRole("button", { name: "Importar" }).click();
    await expect.element(tela.getByText("janeiro.txt")).toBeVisible();
    await observacao.fill("do saldo");
    await tela.getByRole("button", { name: "Importar" }).click();

    await expect.element(tela.getByText("fevereiro.falso")).toBeVisible();
    await expect.element(nota).toHaveValue("da fatura");
    await tela.getByRole("button", { name: "Importar" }).click();
    await expect.element(tela.getByText("fevereiro.txt")).toBeVisible();
    await expect.element(observacao).toHaveValue("do saldo");
  });

  it("abre o primeiro arquivo do lote seguinte com o complemento inicial do estêncil", async () => {
    const { tela, seletor } = await monta();
    await userEvent.upload(seletor(), FATURA_JANEIRO);
    await tela.getByRole("textbox", { name: "Nota" }).fill("da fatura");
    await tela.getByRole("button", { name: "Importar" }).click();
    await expect.element(tela.getByRole("button", { name: "Importar…" })).toBeVisible();

    await userEvent.upload(seletor(), FATURA_FEVEREIRO);

    await expect.element(tela.getByText("fevereiro.falso")).toBeVisible();
    await expect.element(tela.getByRole("textbox", { name: "Nota" })).toHaveValue("");
  });

  it("salva sem tela os próximos arquivos do estêncil no automático, e para no estêncil novo", async () => {
    const { tela, seletor } = await monta();

    await userEvent.upload(seletor(), [FATURA_JANEIRO, FATURA_FEVEREIRO, FATURA_MARCO, JANEIRO]);
    await tela.getByRole("textbox", { name: "Nota" }).fill("da fatura");
    await tela.getByRole("checkbox", { name: "Aplicar aos próximos falsos" }).click();
    await tela.getByRole("button", { name: "Importar" }).click();

    await expect.element(tela.getByText("janeiro.txt")).toBeVisible();
    expect(nomesGravados()).toEqual(["janeiro.falso", "fevereiro.falso", "marco.falso"]);
    expect(notasGravadas()).toEqual(["da fatura", "da fatura", "da fatura"]);
  });

  it("mostra o progresso do automático, e deixa o usuário parar o lote", async () => {
    const { tela, seletor } = await monta();
    await userEvent.upload(seletor(), [FATURA_JANEIRO, FATURA_FEVEREIRO, FATURA_MARCO]);
    await expect.element(tela.getByText("janeiro.falso")).toBeVisible();
    banco.permite(1);
    await tela.getByRole("checkbox", { name: "Aplicar aos próximos falsos" }).click();
    await tela.getByRole("button", { name: "Importar" }).click();

    await expect.element(tela.getByText("Importando 2 de 3…")).toBeVisible();
    await tela.getByRole("button", { name: "Interromper o processo" }).click();
    banco.permite(Number.POSITIVE_INFINITY);

    // o arquivo que o automático salvava fica: o Interromper o processo vale daqui para a frente
    const resumo = tela.getByRole("dialog", { name: "Fim do lote" });
    await expect.element(resumo.getByText("2 importados")).toBeVisible();
    await expect.element(resumo.getByRole("list", { name: "Não processados" })).toHaveTextContent("marco.falso");
    expect(nomesGravados()).toEqual(["janeiro.falso", "fevereiro.falso"]);
  });

  it("para no arquivo já importado, mesmo com o estêncil no automático", async () => {
    const { tela, seletor } = await monta();
    await importaAntes(tela, seletor, FATURA_FEVEREIRO);

    await userEvent.upload(seletor(), [FATURA_JANEIRO, COPIA_DE_FEVEREIRO, FATURA_MARCO]);
    await tela.getByRole("checkbox", { name: "Aplicar aos próximos falsos" }).click();
    await tela.getByRole("button", { name: "Importar" }).click();
    await expect.element(tela.getByText("copia de fevereiro.falso")).toBeVisible();
    await expect.element(tela.getByText(/^Arquivo já importado em /)).toBeVisible();
    await tela.getByRole("button", { name: "Pular" }).click();

    await expect.element(tela.getByRole("dialog", { name: "Fim do lote" })).toBeVisible();
    expect(nomesGravados()).toEqual(["fevereiro.falso", "janeiro.falso", "marco.falso"]);
  });

  it("pula sem tela os próximos arquivos já importados quando o usuário pede", async () => {
    const { tela, seletor } = await monta();
    await importaAntes(tela, seletor, FATURA_FEVEREIRO);
    await importaAntes(tela, seletor, FATURA_MARCO);

    await userEvent.upload(seletor(), [COPIA_DE_FEVEREIRO, COPIA_DE_MARCO, JANEIRO]);
    await expect.element(tela.getByText("copia de fevereiro.falso")).toBeVisible();
    await tela.getByRole("checkbox", { name: "Pular todos os duplicados" }).click();
    await tela.getByRole("button", { name: "Pular" }).click();

    await expect.element(tela.getByText("janeiro.txt")).toBeVisible();
  });

  it("para em cada arquivo já importado quando o usuário não pede pular todos", async () => {
    const { tela, seletor } = await monta();
    await importaAntes(tela, seletor, FATURA_FEVEREIRO);
    await importaAntes(tela, seletor, FATURA_MARCO);

    await userEvent.upload(seletor(), [COPIA_DE_FEVEREIRO, COPIA_DE_MARCO, JANEIRO]);
    await expect.element(tela.getByText("copia de fevereiro.falso")).toBeVisible();
    await tela.getByRole("button", { name: "Pular" }).click();

    await expect.element(tela.getByText("copia de marco.falso")).toBeVisible();
  });

  it("no automático, abre a tela do arquivo que o estêncil recusa, e tira o estêncil do automático", async () => {
    const { tela, seletor } = await monta();

    await userEvent.upload(seletor(), [FATURA_JANEIRO, FATURA_ILEGIVEL, FATURA_MARCO]);
    await expect.element(tela.getByText("janeiro.falso")).toBeVisible();
    await tela.getByRole("checkbox", { name: "Aplicar aos próximos falsos" }).click();
    await tela.getByRole("button", { name: "Importar" }).click();
    await expect.element(tela.getByText("abril.falso")).toBeVisible();
    await expect.element(tela.getByText("Fatura ilegível")).toBeVisible();
    await tela.getByRole("button", { name: "Pular" }).click();

    await expect.element(tela.getByText("marco.falso")).toBeVisible();
    expect(nomesGravados()).toEqual(["janeiro.falso"]);
  });

  it("no automático, abre a tela do arquivo que o banco recusa, com o erro, e tira o estêncil do automático", async () => {
    const { tela, seletor } = await monta();
    banco.recusado = "fevereiro.falso";

    await userEvent.upload(seletor(), [FATURA_JANEIRO, FATURA_FEVEREIRO, FATURA_MARCO]);
    await expect.element(tela.getByText("janeiro.falso")).toBeVisible();
    await tela.getByRole("checkbox", { name: "Aplicar aos próximos falsos" }).click();
    await tela.getByRole("button", { name: "Importar" }).click();
    await expect.element(tela.getByText("fevereiro.falso")).toBeVisible();
    await expect.element(tela.getByText("Erro ao salvar: o banco recusou o arquivo")).toBeVisible();
    await tela.getByRole("button", { name: "Pular" }).click();

    await expect.element(tela.getByText("marco.falso")).toBeVisible();
    expect(nomesGravados()).toEqual(["janeiro.falso"]);
  });

  it("mostra o resumo no fim do lote, com o destino de cada arquivo, na ordem do lote", async () => {
    const { tela, seletor } = await monta();
    await importaAntes(tela, seletor, FATURA_FEVEREIRO);

    await userEvent.upload(seletor(), [FATURA_JANEIRO, COPIA_DE_FEVEREIRO, FATURA_CORROMPIDA, FATURA_MARCO, JANEIRO]);
    await tela.getByRole("checkbox", { name: "Aplicar aos próximos falsos" }).click();
    await tela.getByRole("button", { name: "Importar" }).click();
    await expect.element(tela.getByText("copia de fevereiro.falso")).toBeVisible();
    await tela.getByRole("button", { name: "Pular" }).click();
    await expect.element(tela.getByText("janeiro.txt")).toBeVisible();
    await tela.getByRole("button", { name: "Pular" }).click();

    const resumo = tela.getByRole("dialog", { name: "Fim do lote" });
    await expect.element(resumo.getByText("2 importados · 1 já importado · 1 pulado · 1 não lido")).toBeVisible();
    expect(textos(resumo.getByRole("listitem"))).toEqual([
      "janeiro.falso Importado",
      expect.stringMatching(/^copia de fevereiro\.falso Arquivo já importado em .+,\ncomo falso\.$/),
      "maio.falso Não lido",
      "marco.falso Importado",
      "janeiro.txt Pulado",
    ]);
    expect(resumo.getByText("Processo interrompido").query()).toBeNull();
  });

  it("conta no resumo os arquivos importados e os ofuscados, cada um com o seu destino", async () => {
    const { tela, seletor } = await monta();

    await userEvent.upload(seletor(), [FATURA_JANEIRO, await emBranco("fevereiro.pdf"), FATURA_MARCO]);
    await tela.getByRole("button", { name: "Importar" }).click();
    await expect.element(tela.getByText("fevereiro.pdf")).toBeVisible();
    await escolhe(tela, "Ofuscar");
    await tela.getByRole("button", { name: "Ofuscar" }).click();
    await expect.element(tela.getByText("marco.falso")).toBeVisible();
    await escolhe(tela, "Importar");
    await tela.getByRole("button", { name: "Importar" }).click();

    const resumo = tela.getByRole("dialog", { name: "Fim do lote" });
    await expect.element(resumo.getByText("2 importados · 1 ofuscado")).toBeVisible();
    expect(textos(resumo.getByRole("listitem"))).toEqual([
      "janeiro.falso Importado",
      "fevereiro.pdf Ofuscado",
      "marco.falso Importado",
    ]);
  });

  it("fecha o resumo com o OK, e a janela inicial recebe o próximo lote", async () => {
    const { tela, seletor } = await monta();
    await userEvent.upload(seletor(), [JANEIRO, FEVEREIRO]);
    await tela.getByRole("button", { name: "Pular" }).click();
    await expect.element(tela.getByText("fevereiro.txt")).toBeVisible();
    await tela.getByRole("button", { name: "Pular" }).click();

    await tela.getByRole("button", { name: "OK" }).click();

    expect(tela.getByRole("dialog").query()).toBeNull();
    await userEvent.upload(seletor(), MARCO);
    await expect.element(tela.getByText("marco.txt")).toBeVisible();
  });

  it("não mostra resumo quando o usuário solta um arquivo só", async () => {
    const { tela, seletor } = await monta();

    await importaAntes(tela, seletor, NOTA);

    expect(tela.getByRole("dialog").query()).toBeNull();
  });

  it("mostra a posição do arquivo no lote", async () => {
    const { tela, seletor } = await monta();

    await userEvent.upload(seletor(), [JANEIRO, FEVEREIRO]);
    await expect.element(tela.getByText("1 de 2")).toBeVisible();
    await tela.getByRole("button", { name: "Importar" }).click();

    await expect.element(tela.getByText("2 de 2")).toBeVisible();
  });

  it("não mostra posição quando o usuário solta um arquivo só", async () => {
    const { tela, seletor } = await monta();

    await userEvent.upload(seletor(), NOTA);
    await expect.element(tela.getByText("nota.txt")).toBeVisible();

    expect(tela.getByText("1 de 1").query()).toBeNull();
  });

  it("segue com os próximos arquivos do lote na ação que o usuário deixou", async () => {
    const { tela, seletor } = await monta();

    await userEvent.upload(seletor(), [await emBranco("janeiro.pdf"), await emBranco("fevereiro.pdf")]);
    await expect.element(tela.getByText("janeiro.pdf")).toBeVisible();
    await escolhe(tela, "Ofuscar");
    await expect.element(tela.getByRole("checkbox", { name: "Aplicar aos próximos arquivos", exact: true })).toBeVisible();
    await tela.getByRole("button", { name: "Ofuscar" }).click();
    await expect.element(tela.getByText("fevereiro.pdf")).toBeVisible();
    await expect.element(tela.getByText("Ofuscação")).toBeVisible();
    await tela.getByRole("button", { name: "Ofuscar" }).click();

    await expect.element(tela.getByRole("dialog", { name: "Fim do lote" })).toBeVisible();
    expect(download.baixados.map(({ nome }) => nome)).toEqual([
      expect.stringMatching(/^ofuscado-.+\.pdf$/),
      expect.stringMatching(/^ofuscado-.+\.pdf$/),
    ]);
    await expect.element(tela.getByRole("dialog").getByText("2 ofuscados")).toBeVisible();
  });

  it("guarda a whitelist ao confirmar, e não ao cancelar", async () => {
    const { tela, seletor } = await monta();
    const ofusca = async () => {
      await userEvent.upload(seletor(), await emBranco());
      await escolhe(tela, "Ofuscar");
      return tela.getByRole("textbox", { name: "Palavras preservadas" });
    };

    await (await ofusca()).fill("Saldo");
    await tela.getByRole("button", { name: "Ofuscar" }).click();
    await (await ofusca()).fill("Saldo Total");
    await tela.getByRole("button", { name: "Cancelar" }).click();

    await expect.element(await ofusca()).toHaveValue("Saldo");
  });

  it("não deixa confirmar a ofuscação com a whitelist escrita errado, e diz por quê", async () => {
    const { tela, seletor } = await monta();

    await userEvent.upload(seletor(), await emBranco());
    await escolhe(tela, "Ofuscar");
    await tela.getByRole("textbox", { name: "Palavras preservadas" }).fill("/(abc/");

    await expect.element(tela.getByRole("button", { name: "Ofuscar" })).toBeDisabled();
    await expect.element(tela.getByText(/^Palavras preservadas com erro: \/\(abc\/: /)).toBeVisible();
  });

  it("ofusca o arquivo quando o usuário escolhe Ofuscar na confirmação, sem gravar nada", async () => {
    const { tela, seletor } = await monta();

    await userEvent.upload(seletor(), await emBranco());
    await expect.element(tela.getByText("Não reconhecido")).toBeVisible();
    await escolhe(tela, "Ofuscar");
    await expect.element(tela.getByText("Ofuscação")).toBeVisible();
    await expect.element(tela.getByRole("img", { name: "Máscara" })).toBeVisible();
    await expect.element(tela.getByRole("textbox", { name: "Palavras preservadas" })).toBeVisible();
    await tela.getByRole("button", { name: "Ofuscar" }).click();

    await expect.element(tela.getByRole("button", { name: "Importar…" })).toBeVisible();
    expect(banco.confirmadas).toHaveLength(0);
    expect(download.baixados).toHaveLength(1);
    expect(download.baixados[0]?.dados.type).toBe("application/pdf");
    expect(download.baixados[0]?.nome).toMatch(/^ofuscado-.+\.pdf$/);
  });

  it("começa cada lote em Importar", async () => {
    const { tela, seletor } = await monta();
    await userEvent.upload(seletor(), await emBranco());
    await escolhe(tela, "Ofuscar");
    await tela.getByRole("button", { name: "Ofuscar" }).click();
    await expect.element(tela.getByRole("button", { name: "Importar…" })).toBeVisible();

    await userEvent.upload(seletor(), await emBranco());

    await expect.element(tela.getByText("Não reconhecido")).toBeVisible();
  });

  it("guarda o complemento editado quando o usuário vai a Ofuscar e volta a Importar", async () => {
    const { tela, seletor } = await monta();

    await userEvent.upload(seletor(), FATURA_JANEIRO);
    await tela.getByRole("textbox", { name: "Nota" }).fill("da fatura");
    await escolhe(tela, "Ofuscar");
    await tela.getByRole("textbox", { name: "Palavras preservadas" }).fill("Saldo");
    await escolhe(tela, "Importar");
    await expect.element(tela.getByRole("textbox", { name: "Nota" })).toHaveValue("da fatura");
    await escolhe(tela, "Ofuscar");

    await expect.element(tela.getByRole("textbox", { name: "Palavras preservadas" })).toHaveValue("Saldo");
  });

  it("deixa ofuscar o arquivo já importado", async () => {
    const { tela, seletor } = await monta();
    const pdf = await emBranco();
    await importaAntes(tela, seletor, pdf);

    await userEvent.upload(seletor(), new File([pdf], "copia.pdf", { type: "application/pdf" }));
    await expect.element(tela.getByRole("button", { name: "Importar" })).toBeDisabled();
    await escolhe(tela, "Ofuscar");
    await tela.getByRole("button", { name: "Ofuscar" }).click();

    await expect.element(tela.getByRole("button", { name: "Importar…" })).toBeVisible();
    expect(download.baixados).toHaveLength(1);
  });
});
