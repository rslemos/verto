import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { lePreservadas } from "./preservadas";
import { normaliza } from "./preservadas";
import { preservaTrecho } from "./preservadas";

describe("preservadas", () => {
  it("compara sem diferença de maiúsculas e sem pontuação", () => {
    expect(normaliza("Saldo:")).toBe("saldo");
    expect(normaliza("R$")).toBe("r");
    expect(normaliza("DISPONÍVEL")).toBe("disponível");
  });

  it("lê palavras separadas por qualquer espaço, ignorando o que sobra vazio", () => {
    expect([...lePreservadas("  Saldo\tR$\n\nTotal: -- ")]).toEqual(["saldo", "r", "total"]);
  });

  it("preserva o trecho só quando todas as palavras dele estão na whitelist", () => {
    const preservadas = new Set(["data", "de", "crédito", "do"]);

    expect(preservaTrecho(["Data", "de", "Crédito:"], preservadas)).toBe(true);
    expect(preservaTrecho(["Banco", "do", "Brasil"], preservadas)).toBe(false);
  });

  it("ignora palavra só de pontuação e não preserva trecho sem palavra", () => {
    expect(preservaTrecho(["Data", "-", "Crédito"], new Set(["data", "crédito"]))).toBe(true);
    expect(preservaTrecho(["--"], new Set(["data"]))).toBe(false);
  });
});
