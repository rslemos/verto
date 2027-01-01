import { TestBed } from "@angular/core/testing";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { DbRow } from "../../../electron/api";
import { bancoNaJanela } from "../../../testing/banco";
import { AcervoDaPrevisao } from "./acervo-da-previsao";

describe("AcervoDaPrevisao", () => {
  let consulta: (sql: string) => Promise<DbRow[]>;

  beforeEach(async () => {
    consulta = await bancoNaJanela();
  });

  it("não dá ano nenhum sem documento", async () => {
    expect(await TestBed.inject(AcervoDaPrevisao).anos()).toEqual([]);
  });

  it("dá os anos do mais recente ao mais antigo, com os pagamentos e o informe", async () => {
    await consulta(`INSERT INTO pagamento_bndes (data_credito) VALUES
      ('2024-01-30'), ('2024-12-20'), ('2025-03-01'), ('2026-01-30')`);
    await consulta(`INSERT INTO informe_rendimentos_irpf (ano_calendario, cnpj) VALUES
      (2024, '00.000.000/0001-00'), (2025, '00.000.000/0001-00')`);

    expect(await TestBed.inject(AcervoDaPrevisao).anos()).toEqual([
      { ano: 2026, pagamentos: 1, informe: false },
      { ano: 2025, pagamentos: 1, informe: true },
      { ano: 2024, pagamentos: 2, informe: true },
    ]);
  });

  it("dá o ano do meio sem documento nenhum", async () => {
    await consulta("INSERT INTO pagamento_bndes (data_credito) VALUES ('2022-05-30'), ('2024-05-30')");

    expect(await TestBed.inject(AcervoDaPrevisao).anos()).toEqual([
      { ano: 2024, pagamentos: 1, informe: false },
      { ano: 2023, pagamentos: 0, informe: false },
      { ano: 2022, pagamentos: 1, informe: false },
    ]);
  });

  it("dá o ano só com informe, sem pagamento", async () => {
    await consulta("INSERT INTO informe_rendimentos_irpf (ano_calendario, cnpj) VALUES (2023, '00.000.000/0001-00')");

    expect(await TestBed.inject(AcervoDaPrevisao).anos()).toEqual([{ ano: 2023, pagamentos: 0, informe: true }]);
  });

  it("soma as rubricas de cada código nos pagamentos do ano, em centavos", async () => {
    await consulta(`INSERT INTO pagamento_bndes (id, data_credito, tipo) VALUES
      (1, '2025-01-30', 'mensal'), (2, '2025-12-19', 'decimo-terceiro'), (3, '2026-01-30', NULL)`);
    await consulta(`INSERT INTO pagamento_bndes_rubrica (pagamento_id, linha, codigo, valor) VALUES
      (1, 1, 'Q001', 1000.00), (1, 2, 'Q900', -100.50),
      (2, 1, 'Q001', 500.25), (2, 2, 'Q130', 800.00),
      (3, 1, 'Q001', 1100.00)`);

    const [ano2025, ano2026] = await TestBed.inject(AcervoDaPrevisao).somas([2025, 2026]);

    expect(ano2025?.verbas).toEqual(new Map([["Q001", 150025n], ["Q900", -10050n], ["Q130", 80000n]]));
    expect(ano2026?.verbas).toEqual(new Map([["Q001", 110000n]]));
  });

  it("dá os campos do informe do ano, e nenhum campo ao ano sem informe", async () => {
    await consulta("INSERT INTO informe_rendimentos_irpf (id, ano_calendario, cnpj) VALUES (1, 2025, '00.000.000/0001-00')");
    await consulta(`INSERT INTO informe_rendimentos_irpf_campo (informe_id, campo, valor) VALUES
      (1, 'tributaveis.totalDosRendimentos', 120000.00), (1, 'tributaveis.impostoRetido', 25000.10)`);

    const [ano2025, ano2026] = await TestBed.inject(AcervoDaPrevisao).somas([2025, 2026]);

    expect(ano2025?.campos).toEqual(new Map([["tributaveis.totalDosRendimentos", 12000000n], ["tributaveis.impostoRetido", 2500010n]]));
    expect(ano2026?.campos).toEqual(new Map());
  });

  it("conta os pagamentos de cada tipo em cada ano", async () => {
    await consulta(`INSERT INTO pagamento_bndes (data_credito, tipo) VALUES
      ('2025-01-30', 'mensal'), ('2025-02-27', 'mensal'), ('2025-07-10', 'ferias'), ('2025-12-19', NULL),
      ('2024-12-19', 'decimo-terceiro')`);

    expect(await TestBed.inject(AcervoDaPrevisao).pagamentosPorTipo()).toEqual(new Map([
      [2025, new Map([["mensal", 2], ["ferias", 1], ["sem-tipo", 1]])],
      [2024, new Map([["decimo-terceiro", 1]])],
    ]));
  });

  it("dá os pagamentos, cada um com o ano, o tipo e as verbas", async () => {
    await consulta(`INSERT INTO pagamento_bndes (id, data_credito, tipo) VALUES
      (1, '2025-01-30', 'mensal'), (2, '2025-12-19', NULL)`);
    await consulta(`INSERT INTO pagamento_bndes_rubrica (pagamento_id, linha, codigo, valor) VALUES
      (1, 1, 'Q001', 1.00), (1, 2, 'Q001', 1.00), (1, 3, 'Q900', -1.00), (2, 1, 'Q130', 1.00)`);

    expect(await TestBed.inject(AcervoDaPrevisao).pagamentos()).toEqual([
      { ano: 2025, tipo: "mensal", verbas: new Set(["Q001", "Q900"]) },
      { ano: 2025, tipo: "sem-tipo", verbas: new Set(["Q130"]) },
    ]);
  });

  it("conta os lançamentos de cada rubrica em cada ano", async () => {
    await consulta(`INSERT INTO pagamento_bndes (id, data_credito) VALUES
      (1, '2025-01-30'), (2, '2025-02-27'), (3, '2024-12-19')`);
    await consulta(`INSERT INTO pagamento_bndes_rubrica (pagamento_id, linha, codigo, valor) VALUES
      (1, 1, 'Q001', 1.00), (1, 2, 'Q001', 1.00), (2, 1, 'Q001', 1.00), (2, 2, 'Q900', -1.00), (3, 1, 'Q130', 1.00)`);

    expect(await TestBed.inject(AcervoDaPrevisao).lancamentosPorRubrica()).toEqual(new Map([
      [2025, new Map([["Q001", 3], ["Q900", 1]])],
      [2024, new Map([["Q130", 1]])],
    ]));
  });

  it("dá a descrição mais comum de cada código", async () => {
    await consulta("INSERT INTO pagamento_bndes (id, data_credito) VALUES (1, '2025-01-30')");
    await consulta(`INSERT INTO pagamento_bndes_rubrica (pagamento_id, linha, codigo, descricao, valor) VALUES
      (1, 1, 'Q001', 'SALARIO', 1.00), (1, 2, 'Q001', 'VENCIMENTO', 1.00), (1, 3, 'Q001', 'SALARIO', 1.00),
      (1, 4, 'Q900', NULL, -1.00), (1, 5, 'Q900', 'IMPOSTO', -1.00), (1, 6, 'Q900', NULL, -1.00),
      (1, 7, 'Q130', NULL, 1.00)`);

    expect(await TestBed.inject(AcervoDaPrevisao).descricoes())
      .toEqual(new Map([["Q001", "SALARIO"], ["Q900", "IMPOSTO"]]));
  });

  it("recusa o ano com dois informes", async () => {
    await consulta(`INSERT INTO informe_rendimentos_irpf (id, ano_calendario, cnpj) VALUES
      (1, 2025, '00.000.000/0001-00'), (2, 2025, '00.000.000/0001-00')`);
    await consulta("INSERT INTO informe_rendimentos_irpf_campo (informe_id, campo, valor) VALUES (1, 'tributaveis.totalDosRendimentos', 1.00), (2, 'tributaveis.totalDosRendimentos', 2.00)");

    await expect(TestBed.inject(AcervoDaPrevisao).somas([2025])).rejects.toThrow("Mais de um informe no ano 2025");
  });
});
