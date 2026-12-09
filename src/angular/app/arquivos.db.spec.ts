import { TestBed } from "@angular/core/testing";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { DbRow } from "../../electron/api";
import type { Postgres } from "../../electron/postgres";
import { postgresDeTeste } from "../../testing/banco";
import { Arquivos } from "./arquivos";
import type { DadosExtraidosPagamentoBndes } from "./estencil/bndes/pagamento";
import type { Fisico } from "./estencil/bndes/pagamento";
import { resumo } from "./estencil/resumo";
import type { Texto } from "./pdf/pdf";

const JANELA = 1;

function texto(texto: string): Texto {
  return { texto, pagina: 1, x: 10, y: 20, largura: 30, altura: 9 };
}

// um contracheque inventado, com o mínimo que o estêncil extrairia
const FISICO: Fisico = {
  cabecalho: {
    empresa: undefined, cnpj: undefined, pagina: undefined, predio: undefined, lotacao: undefined, plano: undefined,
    matricula: undefined, nome: texto("Fulano de Tal"), cargo: undefined, funcao: undefined, admissao: undefined,
    dependentesIr: undefined, banco: undefined, agencia: undefined, conta: undefined, competencia: texto("01.03.2026"),
    dataPagamento: texto("20.03.2026"),
  },
  rubricas: [
    { codigo: texto("Q001"), descricao: texto("Salário"), retro: undefined, quantidade: undefined,
      proventos: texto("1.000,00"), descontos: undefined },
  ],
  totais: { proventos: texto("1.000,00"), descontos: undefined },
  previsoes: { proximoAdiantamento: undefined, remuneracaoContratual: undefined, fgtsADepositar: undefined,
    pagamentoLiquido: texto("1.000,00") },
  bases: { ir: undefined, inss: undefined, fgts: undefined, associacoes: undefined, fapes: undefined },
};

const EXTRAIDO: DadosExtraidosPagamentoBndes = {
  estencilId: "pagamento-bndes",
  confianca: 1,
  resumo: resumo(FISICO),
  fisico: FISICO,
};

describe("Arquivos", () => {
  let postgres: Postgres;
  let arquivos: Arquivos;

  async function consulta(sql: string): Promise<DbRow[]> {
    const resultado = await postgres.query(JANELA, sql, [], null);
    if (!resultado.ok) throw new Error(resultado.error.message);
    return resultado.rows;
  }

  beforeEach(async () => {
    postgres = await postgresDeTeste();
    // O mesmo caminho do app, só que sem o IPC no meio.
    window.api = {
      "db:query": (sql, params, tx) => postgres.query(JANELA, sql, params, tx),
      "db:begin": () => postgres.begin(JANELA),
      "db:end": (tx, action) => postgres.end(JANELA, tx, action),
    };
    arquivos = TestBed.inject(Arquivos);
  });

  it("grava o arquivo, o conteúdo e a observação do estêncil zero", async () => {
    const conteudo = new Uint8Array([0x25, 0x50, 0x44, 0x46]);
    const file = new File([conteudo], "extrato.pdf", { type: "application/pdf" });

    await arquivos.salvaEstencilZero(file, "conferir saldo");

    expect(await consulta("SELECT nome, tamanho, mimetype, estencil FROM arquivo")).toEqual([
      { nome: "extrato.pdf", tamanho: 4, mimetype: "application/pdf", estencil: "zero" },
    ]);
    expect(await consulta("SELECT dados FROM arquivo_conteudo")).toEqual([{ dados: Buffer.from(conteudo) }]);
    expect(await consulta("SELECT observacao FROM estencil_zero")).toEqual([{ observacao: "conferir saldo" }]);
  });

  it("grava observação em branco como nula", async () => {
    await arquivos.salvaEstencilZero(new File(["x"], "a.pdf"), "  \n ");

    expect(await consulta("SELECT observacao FROM estencil_zero")).toEqual([{ observacao: null }]);
  });

  it("grava o arquivo, o tipo e o extraído do pagamento do BNDES", async () => {
    await arquivos.salvaEstencilPagamentoBndes(new File(["x"], "contracheque.pdf"), EXTRAIDO, "mensal");

    expect(await consulta("SELECT nome, estencil FROM arquivo")).toEqual([
      { nome: "contracheque.pdf", estencil: "pagamento-bndes" },
    ]);
    const [linha] = await consulta("SELECT tipo, json_extraido FROM estencil_pagamento_bndes");
    expect(linha?.["tipo"]).toBe("mensal");
    expect(JSON.parse(String(linha?.["json_extraido"]))).toEqual(JSON.parse(JSON.stringify(EXTRAIDO)));
  });

  it("grava o pagamento sem tipo quando ninguém o informa", async () => {
    await arquivos.salvaEstencilPagamentoBndes(new File(["x"], "contracheque.pdf"), EXTRAIDO, undefined);

    expect(await consulta("SELECT tipo FROM estencil_pagamento_bndes")).toEqual([{ tipo: null }]);
  });

  it("recusa um tipo de pagamento que não existe", async () => {
    await arquivos.salvaEstencilPagamentoBndes(new File(["x"], "contracheque.pdf"), EXTRAIDO, undefined);

    await expect(consulta("UPDATE estencil_pagamento_bndes SET tipo = 'bonus'")).rejects.toThrow();
  });
});
