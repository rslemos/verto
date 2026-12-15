import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Falsos } from "./falsos";

describe("Falsos", () => {
  it("dá sempre o mesmo falso para o mesmo original", () => {
    const falsos = new Falsos();

    const primeiro = falsos.falso("Fulano de Tal");

    expect(falsos.falso("Fulano de Tal")).toBe(primeiro);
    expect(primeiro).not.toBe("Fulano de Tal");
  });

  it("dá falsos independentes para originais diferentes", () => {
    const falsos = new Falsos();

    const vistos = new Set(Array.from({ length: 20 }, (_, i) => falsos.falso(`Fulano ${i}`)));

    expect(vistos.size).toBe(20);
  });
});
