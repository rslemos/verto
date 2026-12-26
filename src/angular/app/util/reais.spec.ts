import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Reais } from "./reais";

const reais = (centavos: bigint) => new Reais().transform(centavos);

describe("Reais", () => {
  it("escreve os centavos com vírgula e os milhares com ponto", () => {
    expect(reais(123456789n)).toBe("1.234.567,89");
  });

  it("escreve os centavos com dois dígitos", () => {
    expect(reais(5n)).toBe("0,05");
    expect(reais(100n)).toBe("1,00");
  });

  it("escreve o negativo com o sinal na frente", () => {
    expect(reais(-6515n)).toBe("-65,15");
  });
});
