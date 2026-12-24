import { TestBed } from "@angular/core/testing";
import { readdir } from "node:fs/promises";
import { readFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { nuncaImportado } from "../../../../../../testing/documento";
import { DocumentoAberto } from "../../../documento";
import { EstencilInformeRendimentosBndesIn2060 } from "./informe-rendimentos-in2060";

// amostras locais, fora do repositório até a ofuscação ser segura: amostras/informe-rendimentos-bndes-in2060/ tem informes de
// rendimentos, e todo outro PDF debaixo de amostras/ é de outro tipo
const AMOSTRAS = "amostras";
const DESTE_ESTENCIL = "informe-rendimentos-bndes-in2060/";
const amostras = (await readdir(AMOSTRAS, { recursive: true }).catch(() => [])).filter(f => f.endsWith(".pdf"));
const informes = amostras.filter(f => f.startsWith(DESTE_ESTENCIL));
const outros = amostras.filter(f => !f.startsWith(DESTE_ESTENCIL));

// o construtor do estêncil injeta o banco e por isso precisa do contexto de injeção, mesmo que a leitura não use o banco
const estencil = () => TestBed.runInInjectionContext(() => new EstencilInformeRendimentosBndesIn2060());

async function tentaExtrair(bytes: Uint8Array) {
  await using documento = new DocumentoAberto(new File([new Uint8Array(bytes)], "informe.pdf"), nuncaImportado);
  // o await é necessário: sem ele, o documento fecha antes de o estêncil terminar de ler
  return await estencil().tentaExtrair(documento);
}

describe("EstencilInformeRendimentosBndesIn2060", () => {
  it.skipIf(informes.length === 0).each(informes)("acha todos os rótulos da amostra %s", async amostra => {
    const extraido = await tentaExtrair(await readFile(`${AMOSTRAS}/${amostra}`));
    expect(extraido?.confianca).toBe(1);
  });

  it.skipIf(informes.length === 0).each(informes)("extrai o cabeçalho, a fonte e o beneficiário da amostra %s", async amostra => {
    const extraido = await tentaExtrair(await readFile(`${AMOSTRAS}/${amostra}`));
    expect(extraido).toBeDefined();
    const { cabecalho, fontePagadora, beneficiario } = extraido?.resumo ?? {};
    // a ofuscação troca os dígitos, mas não o formato
    expect(cabecalho?.exercicio).toMatch(/^Exercício de \d{4}$/);
    expect(cabecalho?.anoCalendario).toMatch(/^Ano-Calendário de \d{4}$/);
    expect(fontePagadora?.cnpj).toMatch(/^\d\d\.\d{3}\.\d{3}\/\d{4}-\d\d$/);
    expect(beneficiario?.cpf).toMatch(/^\d{3}\.\d{3}\.\d{3}-\d\d$/);
    expect(fontePagadora?.nome).toBeTruthy();
    expect(beneficiario?.nome).toBeTruthy();
    expect(beneficiario?.natureza).toBeTruthy();
  });

  it.skipIf(informes.length === 0).each(informes)("extrai os valores dos quadros 3 a 5 da amostra %s", async amostra => {
    const extraido = await tentaExtrair(await readFile(`${AMOSTRAS}/${amostra}`));
    expect(extraido).toBeDefined();
    const { tributaveis, isentos, exclusivos } = extraido?.resumo ?? {};
    const { descricaoDosOutros, ...valoresIsentos } = isentos ?? {};
    const valores = [tributaveis ?? {}, valoresIsentos, exclusivos ?? {}].flatMap(quadro => Object.entries(quadro));
    expect(valores).toHaveLength(5 + 9 + 3);
    // a ofuscação troca os dígitos, mas não o formato
    for (const [campo, valor] of valores) expect(valor, campo).toMatch(/^\d{1,3}(\.\d{3})*,\d\d$/);
    // só a descrição: sem o rótulo do item e sem os colchetes
    expect(descricaoDosOutros).toMatch(/^[^[]/);
    expect(descricaoDosOutros).not.toMatch(/Outros|especificar|\]$/);
  });

  it.skipIf(informes.length === 0).each(informes)("extrai os processos do quadro 6 da amostra %s", async amostra => {
    const extraido = await tentaExtrair(await readFile(`${AMOSTRAS}/${amostra}`));
    // o bloco vazio do modelo SAP, com "(especificar)" no lugar do número, não é processo
    extraido?.resumo.processos.forEach((processo, i) => {
      expect(processo.numero).toMatch(new RegExp(`^6\\.${i + 1} Número do processo: \\d+$`));
      expect(processo.meses).toMatch(/^\d+(,\d+)?$/);
      expect(processo.natureza).toMatch(/^Natureza do rendimento: /);
      const { numero, meses, natureza, ...valores } = processo;
      expect(Object.keys(valores)).toHaveLength(6);
      for (const [campo, valor] of Object.entries(valores)) expect(valor, campo).toMatch(/^\d{1,3}(\.\d{3})*,\d\d$/);
    });
  });

  it.skipIf(informes.length === 0).each(informes)("extrai os quadros 7 e 8 da amostra %s", async amostra => {
    const extraido = await tentaExtrair(await readFile(`${AMOSTRAS}/${amostra}`));
    expect(extraido?.resumo.informacoesComplementares.length).toBeGreaterThan(0);
    // o rodapé da página, embaixo do quadro 8, não é informação complementar
    expect(extraido?.resumo.informacoesComplementares.join(" ")).not.toMatch(/RESPONSÁVEL|Instrução Normativa/);
    expect(extraido?.resumo.responsavel.nome).toBeTruthy();
    // a ofuscação troca os dígitos, mas não o formato
    expect(extraido?.resumo.responsavel.data).toMatch(/^\d\d\.\d\d\.\d{4}$/);
  });

  it.skipIf(informes.length === 0).each(informes)("junta os pedaços de cada linha do quadro 7 da amostra %s", async amostra => {
    const extraido = await tentaExtrair(await readFile(`${AMOSTRAS}/${amostra}`));
    const linhas = extraido?.fisico.informacoesComplementares ?? [];
    const alturas = linhas.map(linha => linha.y);
    expect(alturas).toEqual([...new Set(alturas)]);
  });

  it.skipIf(outros.length === 0).each(outros)("não reconhece a amostra %s", async amostra => {
    expect(await tentaExtrair(await readFile(`${AMOSTRAS}/${amostra}`))).toBeUndefined();
  });

  it("não reconhece um PDF que só por acaso tem um rótulo no lugar", async () => {
    const doc = await PDFDocument.create();
    // "CPF" dentro da caixa do CPF do beneficiário, que vai de 243 a 273 a partir do topo da página (1138)
    doc.addPage([804, 1138]).drawText("CPF", { x: 81, y: 1138 - 255, size: 9 });
    expect(await tentaExtrair(await doc.save())).toBeUndefined();
  });

  it("não reconhece um arquivo que não é PDF", async () => {
    expect(await tentaExtrair(new TextEncoder().encode("Comprovante de Rendimentos Pagos"))).toBeUndefined();
  });
});
