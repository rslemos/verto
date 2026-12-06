import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { formatSize } from "./format-size";

const NBSP = " ";

describe("formatSize", () => {
  it("mostra em bytes abaixo de 1000, com 0 e 1 no singular", () => {
    expect(formatSize(0)).toBe("0 byte");
    expect(formatSize(1)).toBe("1 byte");
    expect(formatSize(2)).toBe("2 bytes");
    expect(formatSize(999)).toBe("999 bytes");
  });

  it("a partir de 1000 bytes usa base 1000, com uma casa decimal e vírgula", () => {
    expect(formatSize(1000)).toBe(`1,0${NBSP}kB`);
    expect(formatSize(1500)).toBe(`1,5${NBSP}kB`);
    expect(formatSize(1_000_000)).toBe(`1,0${NBSP}MB`);
    expect(formatSize(16_043_213)).toBe(`16,0${NBSP}MB`);
    expect(formatSize(2_093_796_557)).toBe(`2,1${NBSP}GB`);
    expect(formatSize(5_000_000_000_000)).toBe(`5,0${NBSP}TB`);
  });

  it("arredonda o valor exato como o GNOME, com empate exato para o par", () => {
    expect(formatSize(1050)).toBe(`1,1${NBSP}kB`);
    expect(formatSize(1250)).toBe(`1,2${NBSP}kB`);
    expect(formatSize(1750)).toBe(`1,8${NBSP}kB`);
  });

  it("escolhe a unidade antes de arredondar, como o GNOME", () => {
    expect(formatSize(999_949)).toBe(`999,9${NBSP}kB`);
    expect(formatSize(999_950)).toBe(`1000,0${NBSP}kB`);
  });
});
