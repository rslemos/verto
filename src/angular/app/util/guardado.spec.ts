import { TestBed } from "@angular/core/testing";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { guardado } from "./guardado";

const CHAVE = "verto.teste";

function cria() {
  return TestBed.runInInjectionContext(() => guardado(CHAVE));
}

describe("guardado", () => {
  beforeEach(() => localStorage.clear());

  it("começa vazio quando nada foi guardado", () => {
    expect(cria()()).toBe("");
  });

  it("começa com o que a execução anterior guardou", () => {
    const anterior = cria();
    anterior.set("saldo total");
    TestBed.tick();

    expect(cria()()).toBe("saldo total");
  });
});
