import { TestBed } from "@angular/core/testing";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { DbRow } from "../../../electron/api";
import { bancoNaJanela } from "../../../testing/banco";
import { documentoDeTeste } from "../../../testing/documento";
import { Database } from "../database";
import { gravaArquivo } from "./arquivo";
import { procuraImportado } from "./arquivo";

// o SHA-256 de "abc", do exemplo da norma (FIPS 180-2)
const SHA256_DE_ABC = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";

describe("gravaArquivo", () => {
  let consulta: (sql: string) => Promise<DbRow[]>;
  let db: Database;

  beforeEach(async () => {
    consulta = await bancoNaJanela();
    db = TestBed.inject(Database);
  });

  it("grava o SHA-256 do conteúdo", async () => {
    await db.transaction(tx => gravaArquivo(tx, documentoDeTeste("abc", "extrato.pdf"), "zero"));

    expect(await consulta("SELECT sha256 FROM arquivo")).toEqual([{ sha256: SHA256_DE_ABC }]);
  });

  it("recusa gravar de novo o mesmo conteúdo, mesmo com outro nome", async () => {
    await db.transaction(tx => gravaArquivo(tx, documentoDeTeste("abc", "extrato.pdf"), "zero"));

    await expect(
      db.transaction(tx => gravaArquivo(tx, documentoDeTeste("abc", "copia.pdf"), "zero")),
    ).rejects.toMatchObject({ constraint: "arquivo_sha256_unico" });
    expect(await consulta("SELECT nome FROM arquivo")).toEqual([{ nome: "extrato.pdf" }]);
  });
});

describe("procuraImportado", () => {
  let consulta: (sql: string) => Promise<DbRow[]>;
  let db: Database;

  beforeEach(async () => {
    consulta = await bancoNaJanela();
    db = TestBed.inject(Database);
  });

  it("diz quando e com que estêncil o mesmo conteúdo foi gravado", async () => {
    await db.transaction(tx => gravaArquivo(tx, documentoDeTeste("abc", "extrato.pdf"), "pagamento-bndes"));
    const [gravado] = await consulta("SELECT criado_em FROM arquivo");

    expect(await procuraImportado(db, new Blob(["abc"]), new Map([["pagamento-bndes", "pagamento do BNDES"]]))).toEqual({
      quando: gravado?.["criado_em"],
      estencil: "pagamento do BNDES",
    });
  });

  it("diz o id do estêncil que não existe mais", async () => {
    await db.transaction(tx => gravaArquivo(tx, documentoDeTeste("abc", "extrato.pdf"), "aposentado"));

    expect(await procuraImportado(db, new Blob(["abc"]), new Map())).toMatchObject({ estencil: "aposentado" });
  });

  it("não acha o conteúdo nunca gravado", async () => {
    await db.transaction(tx => gravaArquivo(tx, documentoDeTeste("abc", "extrato.pdf"), "zero"));

    expect(await procuraImportado(db, new Blob(["abd"]), new Map())).toBeUndefined();
  });
});
