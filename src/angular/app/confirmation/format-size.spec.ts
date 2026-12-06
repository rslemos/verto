import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { formatSize } from "./format-size";

describe("formatSize", () => {
  it("mostra em bytes abaixo de 1 KB", () => {
    expect(formatSize(0)).toBe("0 B");
    expect(formatSize(1)).toBe("1 B");
    expect(formatSize(1023)).toBe("1.023 B");
  });

  it("passa para a unidade seguinte a cada 1024", () => {
    expect(formatSize(1024)).toBe("1 KB");
    expect(formatSize(1024 ** 2)).toBe("1 MB");
    expect(formatSize(1024 ** 3)).toBe("1 GB");
  });

  it("mostra no máximo uma casa decimal, com vírgula", () => {
    expect(formatSize(1536)).toBe("1,5 KB");
    expect(formatSize(1024 + 100)).toBe("1,1 KB");
    expect(formatSize(1024 * 320)).toBe("320 KB");
  });

  it("fica em GB acima de 1024 GB, com separador de milhar", () => {
    expect(formatSize(5 * 1024 ** 4)).toBe("5.120 GB");
  });

  it("passa para a unidade seguinte quando o arredondamento chega a 1024", () => {
    expect(formatSize(1024 ** 2 - 1)).toBe("1 MB");
    expect(formatSize(1024 ** 3 - 1)).toBe("1 GB");
    expect(formatSize(1024 ** 2 - 52)).toBe("1.023,9 KB");
  });
});
