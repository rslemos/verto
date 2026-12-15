import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Preservadas } from "./preservadas";

describe("preservadas", () => {
  it("compara sem pontuação", () => {
    const preservadas = new Preservadas("saldo: r");

    expect(preservadas.preserva("Saldo R$")).toBe(true);
  });

  it("não diferencia maiúsculas no que foi escrito só em minúsculas", () => {
    const preservadas = new Preservadas(`disponível "valor líquido"`);

    expect(preservadas.preserva("DISPONÍVEL")).toBe(true);
    expect(preservadas.preserva("Valor Líquido")).toBe(true);
  });

  it("diferencia maiúsculas no que foi escrito com alguma maiúscula", () => {
    const preservadas = new Preservadas(`Nome "Valor Líquido"`);

    expect(preservadas.preserva("Nome")).toBe(true);
    expect(preservadas.preserva("NOME")).toBe(false);
    expect(preservadas.preserva("Valor Líquido")).toBe(true);
    expect(preservadas.preserva("VALOR LÍQUIDO")).toBe(false);
  });

  it("lê palavras separadas por qualquer espaço, ignorando o que sobra vazio", () => {
    const preservadas = new Preservadas("  saldo\tr$\n\ntotal: -- ");

    expect(preservadas.preserva("Saldo R$ Total")).toBe(true);
    expect(preservadas.preserva("Saldo Final")).toBe(false);
  });

  it("preserva o trecho só quando todas as palavras dele estão na whitelist", () => {
    const preservadas = new Preservadas("data de crédito do");

    expect(preservadas.preserva("Data de Crédito:")).toBe(true);
    expect(preservadas.preserva("Banco do Brasil")).toBe(false);
  });

  it("ignora palavra só de pontuação e não preserva trecho sem palavra", () => {
    const preservadas = new Preservadas("data crédito");

    expect(preservadas.preserva("Data - Crédito")).toBe(true);
    expect(preservadas.preserva("--")).toBe(false);
  });

  it("preserva o trecho que é a frase entre aspas inteira", () => {
    const preservadas = new Preservadas(`"valor líquido"`);

    expect(preservadas.preserva("VALOR LÍQUIDO:")).toBe(true);
    expect(preservadas.preserva("Valor")).toBe(false);
    expect(preservadas.preserva("Valor Líquido Total")).toBe(false);
  });

  it("aceita frase e palavras soltas na mesma lista", () => {
    const preservadas = new Preservadas(`"banco do brasil" saldo`);

    expect(preservadas.preserva("Banco do Brasil")).toBe(true);
    expect(preservadas.preserva("Saldo")).toBe(true);
    expect(preservadas.preserva("Banco")).toBe(false);
  });

  it("ignora do # até o fim da linha", () => {
    const preservadas = new Preservadas("saldo # total do mês\n# banco\nlíquido");

    expect(preservadas.preserva("Saldo Líquido")).toBe(true);
    expect(preservadas.preserva("Total")).toBe(false);
    expect(preservadas.preserva("Banco")).toBe(false);
  });

  it("trata o # como caractere quando ele não começa um item", () => {
    const preservadas = new Preservadas(`item#3 saldo "nº #3" total`);

    expect(preservadas.preserva("Saldo")).toBe(true);
    expect(preservadas.preserva("Nº #3")).toBe(true);
    expect(preservadas.preserva("Total")).toBe(true);
  });

  it("preserva o trecho inteiro que casa com o regex", () => {
    const preservadas = new Preservadas(String.raw`/Pág \d+ de \d+/`);

    expect(preservadas.preserva("Pág 1 de 2")).toBe(true);
    expect(preservadas.preserva("PÁG 1 DE 2")).toBe(false);
    expect(preservadas.preserva("Pág 1 de 2 - Fulano")).toBe(false);
  });

  it("aplica as flags do regex", () => {
    const preservadas = new Preservadas(String.raw`/pág \d+ de \d+/gi`);

    expect(preservadas.preserva("PÁG 1 DE 2")).toBe(true);
    expect(preservadas.preserva("PÁG 1 DE 2")).toBe(true);
  });

  it("lê o regex com espaço, barra escapada e #", () => {
    const preservadas = new Preservadas(String.raw`/\d+\/\d+ #\d/ saldo`);

    expect(preservadas.preserva("12/2026 #3")).toBe(true);
    expect(preservadas.preserva("Saldo")).toBe(true);
  });
});
