import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { leData } from "./leitura";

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
