import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { leData } from "./leitura";
import { leValor } from "./leitura";

describe("leData", () => {
  it("lê a data como o BNDES a escreve", () => {
    expect(leData("20.03.2026")).toBe("2026-03-20");
  });

  it("recusa a data em outro formato", () => {
    expect(() => leData("20/03/2026")).toThrow("Data ilegível: 20/03/2026");
  });

  it("recusa a data que falta", () => {
    expect(() => leData(null)).toThrow("Data ilegível: null");
  });
});

describe("leValor", () => {
  it("lê o valor como o BNDES o escreve, em centavos", () => {
    expect(leValor("1.234,56")).toBe(123456n);
  });

  it("lê o valor sem separador de milhar", () => {
    expect(leValor("0,07")).toBe(7n);
  });

  it("lê o valor grande sem o ponto de milhar", () => {
    expect(leValor("2299750,00")).toBe(229975000n);
  });

  it("lê o valor negativo com o sinal antes", () => {
    expect(leValor("-65,15")).toBe(-6515n);
  });

  it("lê o valor negativo com o sinal depois", () => {
    expect(leValor("65,15-")).toBe(-6515n);
  });

  it("recusa o valor com sinal antes e depois", () => {
    expect(() => leValor("-65,15-")).toThrow("Valor ilegível: -65,15-");
  });

  it("recusa o valor em outro formato", () => {
    expect(() => leValor("1,234.56")).toThrow("Valor ilegível: 1,234.56");
  });
});
