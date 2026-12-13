import { TestBed } from "@angular/core/testing";
import { readFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Texto } from "../../pdf/pdf";
import { amostrasDe } from "../../../../testing/amostras";
import { confereGabarito } from "../../../../testing/amostras";
import { leAmostra } from "../../../../testing/amostras";
import { DocumentoAberto } from "../documento";
import { EstencilFeriasBndes } from "./ferias";

const AMOSTRAS = "amostras";
const { deste: comprovantes, outras: outros } = amostrasDe("ferias-bndes");

const DATA = /^\d\d\.\d\d\.\d{4}$/;
const PERIODO = /^\d\d\.\d\d\.\d{4} a \d\d\.\d\d\.\d{4}$/;

// os comprovantes antigos trazem os períodos em branco: ou vêm os dois, ou nenhum
function confereOsPeriodos(aquisitivo: Texto | undefined, concedidos: Texto | undefined): void {
  if (aquisitivo === undefined) {
    expect(concedidos).toBeUndefined();
  } else {
    expect(aquisitivo.texto).toMatch(PERIODO);
    expect(concedidos?.texto).toMatch(PERIODO);
  }
}

// o construtor do estêncil injeta o banco e por isso precisa do contexto de injeção, mesmo que a leitura não use o banco
const estencil = () => TestBed.runInInjectionContext(() => new EstencilFeriasBndes());

async function tentaExtrair(bytes: Uint8Array) {
  await using documento = new DocumentoAberto(new File([new Uint8Array(bytes)], "ferias.pdf"));
  // o await é necessário: sem ele, o documento fecha antes de o estêncil terminar de ler
  return await estencil().tentaExtrair(documento);
}

describe("EstencilFeriasBndes", () => {
  it.skipIf(comprovantes.length === 0).each(comprovantes)("extrai da amostra %s o que diz o gabarito", async amostra => {
    await confereGabarito(amostra, await tentaExtrair(await leAmostra(amostra)));
  });

  // inclusive nos comprovantes antigos, que dizem "Período Concedido", no singular
  it.skipIf(comprovantes.length === 0).each(comprovantes)("acha todos os rótulos da amostra %s", async amostra => {
    const extraido = await tentaExtrair(await readFile(`${AMOSTRAS}/${amostra}`));
    expect(extraido?.confianca).toBe(1);
  });

  it.skipIf(comprovantes.length === 0).each(comprovantes)("extrai o cabeçalho da amostra %s", async amostra => {
    const extraido = await tentaExtrair(await readFile(`${AMOSTRAS}/${amostra}`));
    expect(extraido).toBeDefined();
    const { periodoAquisitivo, periodosConcedidos, ...resto } = extraido?.fisico.cabecalho ?? {};
    const vazios = Object.entries(resto).filter(([, valor]) => !valor?.texto).map(([campo]) => campo);
    expect(vazios).toEqual([]);
    // a ofuscação troca os dígitos, mas não o formato
    expect(extraido?.fisico.cabecalho.dataEmissao?.texto).toMatch(DATA);
    expect(extraido?.fisico.cabecalho.dataCredito?.texto).toMatch(DATA);
    confereOsPeriodos(periodoAquisitivo, periodosConcedidos);
  });

  it.skipIf(comprovantes.length === 0).each(comprovantes)("extrai as rubricas da amostra %s", async amostra => {
    const extraido = await tentaExtrair(await readFile(`${AMOSTRAS}/${amostra}`));
    expect(extraido?.fisico.rubricas.length).toBeGreaterThan(0);
    for (const rubrica of extraido?.fisico.rubricas ?? []) {
      expect(rubrica.codigo).toBeDefined();
      expect(rubrica.descricao).toBeDefined();
      // toda rubrica é provento ou desconto, nunca os dois
      expect([rubrica.proventos, rubrica.descontos].filter(valor => valor !== undefined)).toHaveLength(1);
    }
  });

  it.skipIf(comprovantes.length === 0).each(comprovantes)("extrai os totais e o valor líquido da amostra %s", async amostra => {
    const extraido = await tentaExtrair(await readFile(`${AMOSTRAS}/${amostra}`));
    expect(extraido).toBeDefined();
    const valores = { ...extraido?.fisico.totais, valorLiquido: extraido?.fisico.valorLiquido };
    expect(Object.keys(valores)).toHaveLength(3);
    // a ofuscação troca os dígitos, mas não o formato
    for (const [campo, valor] of Object.entries(valores)) expect(valor?.texto, campo).toMatch(/^\d{1,3}(\.\d{3})*,\d\d$/);
  });

  it.skipIf(comprovantes.length === 0).each(comprovantes)("extrai o recibo de quitação da amostra %s", async amostra => {
    const extraido = await tentaExtrair(await readFile(`${AMOSTRAS}/${amostra}`));
    expect(extraido).toBeDefined();
    const { periodoAquisitivo, periodosConcedidos, ...resto } = extraido?.fisico.recibo ?? {};
    const vazios = Object.entries(resto).filter(([, valor]) => !valor?.texto).map(([campo]) => campo);
    expect(vazios).toEqual([]);
    expect(extraido?.fisico.recibo.empresa?.texto).toBe(extraido?.fisico.cabecalho.empresa?.texto);
    expect(extraido?.fisico.recibo.dataComunicacao?.texto).toMatch(DATA);
    expect(extraido?.fisico.recibo.situacao?.texto)
      .toMatch(/^Recibo de quitação de férias (pendente|registrado eletronicamente pelo empregado em \d\d\.\d\d\.\d{4})$/);
    confereOsPeriodos(periodoAquisitivo, periodosConcedidos);
  });

  it.skipIf(comprovantes.length === 0).each(comprovantes)("resume a amostra %s seguindo o físico pelo mesmo caminho", async amostra => {
    const extraido = await tentaExtrair(await readFile(`${AMOSTRAS}/${amostra}`));
    expect(extraido).toBeDefined();
    expect(extraido?.resumo.cabecalho.nome).toBe(extraido?.fisico.cabecalho.nome?.texto);
    expect(extraido?.resumo.rubricas).toHaveLength(extraido?.fisico.rubricas.length ?? -1);
    extraido?.fisico.rubricas.forEach((rubrica, i) => {
      expect(extraido.resumo.rubricas[i]?.proventos).toBe(rubrica.proventos?.texto ?? null);
    });
  });

  it.skipIf(outros.length === 0).each(outros)("não reconhece a amostra %s", async amostra => {
    expect(await tentaExtrair(await readFile(`${AMOSTRAS}/${amostra}`))).toBeUndefined();
  });

  it("não reconhece um PDF que só por acaso tem um rótulo no lugar", async () => {
    const doc = await PDFDocument.create();
    // "Total" dentro da caixa do total, que vai de 560 a 584 a partir do topo de uma página A4 (842)
    doc.addPage([595, 842]).drawText("Total", { x: 300, y: 842 - 572, size: 9 });
    expect(await tentaExtrair(await doc.save())).toBeUndefined();
  });

  it("não reconhece um arquivo que não é PDF", async () => {
    expect(await tentaExtrair(new TextEncoder().encode("Comunicação e Comprovante de Férias"))).toBeUndefined();
  });
});
