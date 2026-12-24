import { TestBed } from "@angular/core/testing";
import { readdir } from "node:fs/promises";
import { readFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { nuncaImportado } from "../../../../../testing/documento";
import { DocumentoAberto } from "../../documento";
import { leValor } from "../leitura";
import { EstencilPagamentoBndes } from "./pagamento";

// amostras locais, fora do repositório até a ofuscação ser segura: amostras/pagamento-bndes/ tem contracheques,
// e todo outro PDF debaixo de amostras/ é de outro tipo
const AMOSTRAS = "amostras";
const DESTE_ESTENCIL = "pagamento-bndes/";
const amostras = (await readdir(AMOSTRAS, { recursive: true }).catch(() => [])).filter(f => f.endsWith(".pdf"));
const contracheques = amostras.filter(f => f.startsWith(DESTE_ESTENCIL));
const outros = amostras.filter(f => !f.startsWith(DESTE_ESTENCIL));

// o construtor do estêncil injeta o banco e por isso precisa do contexto de injeção, mesmo que a leitura não use o banco
const estencil = () => TestBed.runInInjectionContext(() => new EstencilPagamentoBndes());

async function tentaExtrair(bytes: Uint8Array) {
  await using documento = new DocumentoAberto(new File([new Uint8Array(bytes)], "extrato.pdf"), nuncaImportado);
  // o await é necessário: sem ele, o documento fecha antes de o estêncil terminar de ler
  return await estencil().tentaExtrair(documento);
}

describe("EstencilPagamentoBndes", () => {
  it.skipIf(contracheques.length === 0).each(contracheques)("reconhece a amostra %s", async amostra => {
    const extraido = await tentaExtrair(await readFile(`${AMOSTRAS}/${amostra}`));
    expect(extraido?.confianca).toBeGreaterThan(0);
  });

  it.skipIf(contracheques.length === 0).each(contracheques)("extrai todo o cabeçalho da amostra %s", async amostra => {
    const extraido = await tentaExtrair(await readFile(`${AMOSTRAS}/${amostra}`));
    expect(extraido).toBeDefined();
    const vazios = Object.entries(extraido?.fisico.cabecalho ?? {}).filter(([, valor]) => !valor?.texto).map(([campo]) => campo);
    expect(vazios).toEqual([]);
    // a ofuscação troca os dígitos, mas não o formato
    expect(extraido?.fisico.cabecalho.competencia?.texto).toMatch(/^\d\d\.\d\d\.\d{4}$/);
    expect(extraido?.fisico.cabecalho.dataPagamento?.texto).toMatch(/^\d\d\.\d\d\.\d{4}$/);
  });

  it.skipIf(contracheques.length === 0).each(contracheques)("extrai as rubricas da amostra %s", async amostra => {
    const extraido = await tentaExtrair(await readFile(`${AMOSTRAS}/${amostra}`));
    expect(extraido?.fisico.rubricas.length).toBeGreaterThan(0);
    for (const rubrica of extraido?.fisico.rubricas ?? []) {
      expect(rubrica.codigo).toBeDefined();
      expect(rubrica.descricao).toBeDefined();
      // toda rubrica é provento ou desconto, nunca os dois
      expect([rubrica.proventos, rubrica.descontos].filter(valor => valor !== undefined)).toHaveLength(1);
    }
  });

  it.skipIf(contracheques.length === 0).each(contracheques)("junta as rubricas de todas as páginas da amostra %s", async amostra => {
    const arquivo = new File([await readFile(`${AMOSTRAS}/${amostra}`)], amostra);
    await using documento = new DocumentoAberto(arquivo, nuncaImportado);
    const paginas = (await documento.comoPdf())?.paginas ?? 0;
    const extraido = await estencil().tentaExtrair(documento);
    const paginasDasRubricas = new Set(extraido?.fisico.rubricas.map(rubrica => rubrica.codigo?.pagina));
    expect([...paginasDasRubricas]).toEqual(Array.from({ length: paginas }, (_, i) => i + 1));
  });

  it.skipIf(contracheques.length === 0).each(contracheques)("extrai totais, previsões e bases da amostra %s", async amostra => {
    const extraido = await tentaExtrair(await readFile(`${AMOSTRAS}/${amostra}`));
    expect(extraido).toBeDefined();
    const valores = { ...extraido?.fisico.totais, ...extraido?.fisico.previsoes, ...extraido?.fisico.bases };
    expect(Object.keys(valores)).toHaveLength(11);
    // a ofuscação troca os dígitos, mas não o formato
    for (const [campo, valor] of Object.entries(valores)) expect(valor?.texto, campo).toMatch(/^\d{1,3}(\.\d{3})*,\d\d$/);
  });

  it.skipIf(contracheques.length === 0).each(contracheques)("resume a amostra %s seguindo o físico pelo mesmo caminho", async amostra => {
    const extraido = await tentaExtrair(await readFile(`${AMOSTRAS}/${amostra}`));
    expect(extraido).toBeDefined();
    expect(extraido?.resumo.cabecalho.nome).toBe(extraido?.fisico.cabecalho.nome?.texto);
    expect(extraido?.resumo.rubricas).toHaveLength(extraido?.fisico.rubricas.length ?? -1);
    extraido?.fisico.rubricas.forEach((rubrica, i) => {
      expect(extraido.resumo.rubricas[i]?.proventos).toBe(rubrica.proventos?.texto ?? null);
    });
  });

  it.skipIf(contracheques.length === 0).each(contracheques)("lê todos os valores da amostra %s", async amostra => {
    const extraido = await tentaExtrair(await readFile(`${AMOSTRAS}/${amostra}`));
    if (!extraido) throw new Error(`a amostra ${amostra} não foi reconhecida`);
    const { rubricas, totais, previsoes, bases } = extraido.resumo;
    const valores = [
      ...rubricas.flatMap(({ quantidade, proventos, descontos }) => [quantidade, proventos, descontos]),
      ...Object.values(totais), ...Object.values(previsoes), ...Object.values(bases),
    ];
    for (const valor of valores) if (valor !== null) expect(() => leValor(valor)).not.toThrow();
  });

  it.skipIf(outros.length === 0).each(outros)("não reconhece a amostra %s", async amostra => {
    expect(await tentaExtrair(await readFile(`${AMOSTRAS}/${amostra}`))).toBeUndefined();
  });

  it("não reconhece um PDF que só por acaso tem um rótulo no lugar", async () => {
    const doc = await PDFDocument.create();
    // "Total" dentro da caixa do total, que vai de 540 a 562 a partir do topo de uma página A4 (842)
    doc.addPage([595, 842]).drawText("Total", { x: 50, y: 842 - 555, size: 9 });
    expect(await tentaExtrair(await doc.save())).toBeUndefined();
  });

  it("não reconhece um arquivo que não é PDF", async () => {
    expect(await tentaExtrair(new TextEncoder().encode("Competência Data Pagamento"))).toBeUndefined();
  });
});
