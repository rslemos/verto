import { TestBed } from "@angular/core/testing";
import { PDFDocument } from "pdf-lib";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { page } from "vitest/browser";
import { userEvent } from "vitest/browser";
import type { DbBeginResult } from "../../../electron/api";
import type { DbEndResult } from "../../../electron/api";
import type { DbResult } from "../../../electron/api";
import type { DbValue } from "../../../electron/api";
import type { ElectronApi } from "../../../electron/api";
import type { TxId } from "../../../electron/api";
import { Importacao } from "./importacao";
import { Download } from "../download";

interface Instrucao {
  readonly sql: string;
  readonly params: readonly DbValue[];
}

/**
 * O banco do outro lado do IPC. Guarda as instruções de cada transação confirmada.
 * A transação desfeita não deixa nada.
 * O SELECT procura, pelo hash, o arquivo gravado nas transações confirmadas.
 * As outras instruções devolvem uma linha com id 1, como o INSERT ... RETURNING id do arquivo.
 */
class BancoFalso implements ElectronApi {
  readonly confirmadas: (readonly Instrucao[])[] = [];
  private readonly abertas = new Map<TxId, Instrucao[]>();
  private ultima = 0;

  async "db:begin"(): Promise<DbBeginResult> {
    const tx = `tx${++this.ultima}`;
    this.abertas.set(tx, []);
    return { ok: true, tx };
  }

  async "db:query"(sql: string, params: readonly DbValue[], tx: TxId | null): Promise<DbResult> {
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

let banco: BancoFalso;
let download: DownloadFalso;

beforeEach(() => {
  banco = new BancoFalso();
  window.api = banco;
  download = new DownloadFalso();
  localStorage.clear();
  TestBed.configureTestingModule({ providers: [{ provide: Download, useValue: download }] });
});

function monta() {
  const fixture = TestBed.createComponent(Importacao);
  fixture.detectChanges();
  const tela = page.elementLocator(fixture.nativeElement);
  // a janela de escolha de arquivo é do sistema: o arquivo escolhido chega pelo campo escondido que ela preenche
  const campo = tela.element().querySelector("input[type=file]");
  if (!(campo instanceof HTMLInputElement)) throw new Error("a importação não mostra o campo de arquivo");
  return { tela, seletor: page.elementLocator(campo) };
}

const NOTA = new File(["só texto"], "nota.txt", { type: "text/plain" });

// arquivos de texto, que só o estêncil zero lê; com o mesmo texto, seriam o mesmo arquivo
const JANEIRO = new File(["saldo de janeiro"], "janeiro.txt", { type: "text/plain" });
const FEVEREIRO = new File(["saldo de fevereiro"], "fevereiro.txt", { type: "text/plain" });
const MARCO = new File(["saldo de março"], "marco.txt", { type: "text/plain" });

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

describe("Importacao", () => {
  it("grava o arquivo não reconhecido com a observação do usuário", async () => {
    const { tela, seletor } = monta();

    await userEvent.upload(seletor, NOTA);
    await expect.element(tela.getByText("Não reconhecido")).toBeVisible();
    await tela.getByRole("textbox", { name: "Observação" }).fill("conferir o saldo");
    await tela.getByRole("button", { name: "Confirmar" }).click();

    await expect.element(tela.getByText("Arraste arquivos aqui")).toBeVisible();
    expect(banco.confirmadas).toHaveLength(1);
    expect(banco.confirmadas[0]).toContainEqual({
      sql: "INSERT INTO estencil_zero (arquivo_id, observacao) VALUES ($1, $2)",
      params: [1, "conferir o saldo"],
    });
  });

  it("não deixa gravar de novo o arquivo já importado, e diz quando foi importado", async () => {
    const { tela, seletor } = monta();
    await userEvent.upload(seletor, NOTA);
    await tela.getByRole("button", { name: "Confirmar" }).click();
    await expect.element(tela.getByText("Arraste arquivos aqui")).toBeVisible();

    await userEvent.upload(seletor, new File([NOTA], "copia da nota.txt", { type: "text/plain" }));

    await expect.element(tela.getByText(/^Arquivo já importado em .+, pelo estêncil zero\.$/)).toBeVisible();
    await expect.element(tela.getByRole("button", { name: "Confirmar" })).toBeDisabled();
    await tela.getByRole("button", { name: "Cancelar" }).click();
    await expect.element(tela.getByText("Arraste arquivos aqui")).toBeVisible();
    expect(banco.confirmadas).toHaveLength(1);
  });

  it("volta à área de soltar sem gravar nada quando o usuário cancela", async () => {
    const { tela, seletor } = monta();

    await userEvent.upload(seletor, NOTA);
    await expect.element(tela.getByText("Não reconhecido")).toBeVisible();
    await tela.getByRole("button", { name: "Cancelar" }).click();

    await expect.element(tela.getByText("Arraste arquivos aqui")).toBeVisible();
    expect(banco.confirmadas).toHaveLength(0);
  });

  it("apresenta os arquivos recebidos juntos um por vez, na ordem em que chegaram", async () => {
    const { tela, seletor } = monta();

    await userEvent.upload(seletor, [JANEIRO, FEVEREIRO]);
    await expect.element(tela.getByText("janeiro.txt")).toBeVisible();
    await tela.getByRole("textbox", { name: "Observação" }).fill("primeiro");
    await tela.getByRole("button", { name: "Confirmar" }).click();
    await expect.element(tela.getByText("fevereiro.txt")).toBeVisible();
    await tela.getByRole("textbox", { name: "Observação" }).fill("segundo");
    await tela.getByRole("button", { name: "Confirmar" }).click();

    await expect.element(tela.getByText("Arraste arquivos aqui")).toBeVisible();
    expect(nomesGravados()).toEqual(["janeiro.txt", "fevereiro.txt"]);
    const observacoes = banco.confirmadas.flat()
      .filter(({ sql }) => sql.startsWith("INSERT INTO estencil_zero "))
      .map(({ params }) => params[1]);
    expect(observacoes).toEqual(["primeiro", "segundo"]);
  });

  it("pula o arquivo quando o usuário pede, e segue com o próximo", async () => {
    const { tela, seletor } = monta();

    await userEvent.upload(seletor, [JANEIRO, FEVEREIRO]);
    await expect.element(tela.getByText("janeiro.txt")).toBeVisible();
    await tela.getByRole("button", { name: "Pular" }).click();
    await expect.element(tela.getByText("fevereiro.txt")).toBeVisible();
    await tela.getByRole("button", { name: "Confirmar" }).click();

    await expect.element(tela.getByText("Arraste arquivos aqui")).toBeVisible();
    expect(nomesGravados()).toEqual(["fevereiro.txt"]);
  });

  it("interrompe o processo: os arquivos já gravados ficam, e o arquivo da tela e os seguintes ficam de fora", async () => {
    const { tela, seletor } = monta();

    await userEvent.upload(seletor, [JANEIRO, FEVEREIRO, MARCO]);
    await expect.element(tela.getByText("janeiro.txt")).toBeVisible();
    await tela.getByRole("button", { name: "Confirmar" }).click();
    await expect.element(tela.getByText("fevereiro.txt")).toBeVisible();
    await tela.getByRole("button", { name: "Mais opções" }).click();
    await page.getByRole("menuitem", { name: "Interromper o processo" }).click();

    await expect.element(tela.getByText("Arraste arquivos aqui")).toBeVisible();
    expect(nomesGravados()).toEqual(["janeiro.txt"]);
  });

  it("mostra a posição do arquivo no lote", async () => {
    const { tela, seletor } = monta();

    await userEvent.upload(seletor, [JANEIRO, FEVEREIRO]);
    await expect.element(tela.getByText("1 de 2")).toBeVisible();
    await tela.getByRole("button", { name: "Confirmar" }).click();

    await expect.element(tela.getByText("2 de 2")).toBeVisible();
  });

  it("não mostra posição quando o usuário solta um arquivo só", async () => {
    const { tela, seletor } = monta();

    await userEvent.upload(seletor, NOTA);
    await expect.element(tela.getByText("nota.txt")).toBeVisible();

    expect(tela.getByText("1 de 1").query()).toBeNull();
  });

  it("baixa o PDF ofuscado, sem gravar nada, no modo ofuscar", async () => {
    const { tela, seletor } = monta();

    await tela.getByText("Arraste arquivos aqui").click({ modifiers: ["Alt"] });
    await userEvent.upload(seletor, await emBranco());
    await expect.element(tela.getByText("Ofuscação")).toBeVisible();
    await expect.element(tela.getByRole("img", { name: "Máscara" })).toBeVisible();
    await expect.element(tela.getByRole("textbox", { name: "Palavras preservadas" })).toBeVisible();
    await tela.getByRole("button", { name: "Confirmar" }).click();

    await expect.element(tela.getByText("Arraste arquivos aqui")).toBeVisible();
    expect(banco.confirmadas).toHaveLength(0);
    expect(download.baixados).toHaveLength(1);
    expect(download.baixados[0]?.dados.type).toBe("application/pdf");
    expect(download.baixados[0]?.nome).toMatch(/^ofuscado-.+\.pdf$/);
  });

  it("ofusca todos os arquivos recebidos juntos no modo ofuscar", async () => {
    const { tela, seletor } = monta();

    await tela.getByText("Arraste arquivos aqui").click({ modifiers: ["Alt"] });
    await userEvent.upload(seletor, [await emBranco("janeiro.pdf"), await emBranco("fevereiro.pdf")]);
    await expect.element(tela.getByText("janeiro.pdf")).toBeVisible();
    await tela.getByRole("button", { name: "Confirmar" }).click();
    await expect.element(tela.getByText("fevereiro.pdf")).toBeVisible();
    await expect.element(tela.getByText("Ofuscação")).toBeVisible();
    await tela.getByRole("button", { name: "Confirmar" }).click();

    await expect.element(tela.getByText("Arraste arquivos aqui")).toBeVisible();
    expect(download.baixados.map(({ nome }) => nome)).toEqual([
      expect.stringMatching(/^ofuscado-.+\.pdf$/),
      expect.stringMatching(/^ofuscado-.+\.pdf$/),
    ]);
  });

  it("guarda a whitelist ao confirmar, e não ao cancelar", async () => {
    const { tela, seletor } = monta();
    const ofusca = async () => {
      await tela.getByText("Arraste arquivos aqui").click({ modifiers: ["Alt"] });
      await userEvent.upload(seletor, await emBranco());
      return tela.getByRole("textbox", { name: "Palavras preservadas" });
    };

    await (await ofusca()).fill("Saldo");
    await tela.getByRole("button", { name: "Confirmar" }).click();
    await (await ofusca()).fill("Saldo Total");
    await tela.getByRole("button", { name: "Cancelar" }).click();

    await expect.element(await ofusca()).toHaveValue("Saldo");
  });

  it("não deixa confirmar a ofuscação com a whitelist escrita errado, e diz por quê", async () => {
    const { tela, seletor } = monta();

    await tela.getByText("Arraste arquivos aqui").click({ modifiers: ["Alt"] });
    await userEvent.upload(seletor, await emBranco());
    await tela.getByRole("textbox", { name: "Palavras preservadas" }).fill("/(abc/");

    await expect.element(tela.getByRole("button", { name: "Confirmar" })).toBeDisabled();
    await expect.element(tela.getByText(/^Palavras preservadas com erro: \/\(abc\/: /)).toBeVisible();
  });
});
