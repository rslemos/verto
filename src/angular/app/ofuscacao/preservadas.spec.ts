import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { lePreservadas } from "./preservadas";
import { normaliza } from "./preservadas";

describe("preservadas", () => {
  it("compara sem diferença de maiúsculas e sem pontuação", () => {
    expect(normaliza("Saldo:")).toBe("saldo");
    expect(normaliza("R$")).toBe("r");
    expect(normaliza("DISPONÍVEL")).toBe("disponível");
  });

  it("lê palavras separadas por qualquer espaço, ignorando o que sobra vazio", () => {
    expect([...lePreservadas("  Saldo\tR$\n\nTotal: -- ")]).toEqual(["saldo", "r", "total"]);
  });
});
