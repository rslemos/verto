import { readdir } from "node:fs/promises";
import { readFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { DocumentoAberto } from "../documento";
import { EstencilFeriasBndes } from "./ferias";

// amostras locais, fora do repositório até a ofuscação ser segura: amostras/ferias-bndes/ tem comprovantes de férias,
// e todo outro PDF debaixo de amostras/ é de outro tipo
const AMOSTRAS = "amostras";
const DESTE_ESTENCIL = "ferias-bndes/";
const amostras = (await readdir(AMOSTRAS, { recursive: true }).catch(() => [])).filter(f => f.endsWith(".pdf"));
const comprovantes = amostras.filter(f => f.startsWith(DESTE_ESTENCIL));
const outros = amostras.filter(f => !f.startsWith(DESTE_ESTENCIL));

const DATA = /^\d\d\.\d\d\.\d{4}$/;
const PERIODO = /^\d\d\.\d\d\.\d{4} a \d\d\.\d\d\.\d{4}$/;

async function tentaExtrair(bytes: Uint8Array) {
  await using documento = new DocumentoAberto(new File([new Uint8Array(bytes)], "ferias.pdf"));
  // o await é necessário: sem ele, o documento fecha antes de o estêncil terminar de ler
  return await new EstencilFeriasBndes().tentaExtrair(documento);
}

describe("EstencilFeriasBndes", () => {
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
    // os comprovantes antigos trazem os períodos em branco: ou vêm os dois, ou nenhum
    if (periodoAquisitivo === undefined) {
      expect(periodosConcedidos).toBeUndefined();
    } else {
      expect(periodoAquisitivo.texto).toMatch(PERIODO);
      expect(periodosConcedidos?.texto).toMatch(PERIODO);
    }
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
