import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { deslocaDataPdf } from "./datas";
import { sorteiaDeslocamento } from "./datas";

const DIA = 24 * 60 * 60 * 1000;

describe("deslocaDataPdf", () => {
  it("anda a data mantendo as partes e o fuso", () => {
    expect(deslocaDataPdf("D:20261103102030-03'00'", DIA + 1000)).toBe("D:20261104102031-03'00'");
    expect(deslocaDataPdf("D:20261231", DIA)).toBe("D:20270101");
    expect(deslocaDataPdf("D:2026", -400 * DIA)).toBe("D:2024");
  });

  it("embaralha o que não é data", () => {
    expect(deslocaDataPdf("ontem", DIA)).toMatch(/^[a-z]{5}$/);
  });
});

describe("sorteiaDeslocamento", () => {
  it("leva a data de criação para entre 2000 e agora", () => {
    const criacao = new Date("2026-11-03T10:20:30Z");
    for (let i = 0; i < 100; i++) {
      const nova = criacao.getTime() + sorteiaDeslocamento(criacao);
      expect(nova).toBeGreaterThanOrEqual(Date.UTC(2000, 0, 1));
      expect(nova).toBeLessThanOrEqual(Date.now());
    }
  });
});
