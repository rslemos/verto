import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Preservadas } from "./preservadas";

describe("preservadas", () => {
  it("compara sem pontuação", () => {
    const preservadas = new Preservadas("saldo: r");

    expect(preservadas.passa("Saldo R$")).toBe("Saldo R$");
  });

  it("não diferencia maiúsculas no que foi escrito só em minúsculas", () => {
    const preservadas = new Preservadas(`disponível "valor líquido"`);

    expect(preservadas.passa("DISPONÍVEL")).toBe("DISPONÍVEL");
    expect(preservadas.passa("Valor Líquido")).toBe("Valor Líquido");
  });

  it("diferencia maiúsculas no que foi escrito com alguma maiúscula", () => {
    const preservadas = new Preservadas(`Nome "Valor Líquido"`);

    expect(preservadas.passa("Nome")).toBe("Nome");
    expect(preservadas.passa("NOME")).toBeUndefined();
    expect(preservadas.passa("Valor Líquido")).toBe("Valor Líquido");
    expect(preservadas.passa("VALOR LÍQUIDO")).toBeUndefined();
  });

  it("lê palavras separadas por qualquer espaço, ignorando o que sobra vazio", () => {
    const preservadas = new Preservadas("  saldo\tr$\n\ntotal: -- ");

    expect(preservadas.passa("Saldo R$ Total")).toBe("Saldo R$ Total");
    expect(preservadas.passa("Saldo Final")).toBeUndefined();
  });

  it("preserva o trecho só quando todas as palavras dele estão na whitelist", () => {
    const preservadas = new Preservadas("data de crédito do");

    expect(preservadas.passa("Data de Crédito:")).toBe("Data de Crédito:");
    expect(preservadas.passa("Banco do Brasil")).toBeUndefined();
  });

  it("ignora palavra só de pontuação e não preserva trecho sem palavra", () => {
    const preservadas = new Preservadas("data crédito");

    expect(preservadas.passa("Data - Crédito")).toBe("Data - Crédito");
    expect(preservadas.passa("--")).toBeUndefined();
  });

  it("preserva o trecho que é a frase entre aspas inteira", () => {
    const preservadas = new Preservadas(`"valor líquido"`);

    expect(preservadas.passa("VALOR LÍQUIDO:")).toBe("VALOR LÍQUIDO:");
    expect(preservadas.passa("Valor")).toBeUndefined();
    expect(preservadas.passa("Valor Líquido Total")).toBeUndefined();
  });

  it("aceita frase e palavras soltas na mesma lista", () => {
    const preservadas = new Preservadas(`"banco do brasil" saldo`);

    expect(preservadas.passa("Banco do Brasil")).toBe("Banco do Brasil");
    expect(preservadas.passa("Saldo")).toBe("Saldo");
    expect(preservadas.passa("Banco")).toBeUndefined();
  });

  it("ignora do # até o fim da linha", () => {
    const preservadas = new Preservadas("saldo # total do mês\n# banco\nlíquido");

    expect(preservadas.passa("Saldo Líquido")).toBe("Saldo Líquido");
    expect(preservadas.passa("Total")).toBeUndefined();
    expect(preservadas.passa("Banco")).toBeUndefined();
  });

  it("trata o # como caractere quando ele não começa um item", () => {
    const preservadas = new Preservadas(`item#3 saldo "nº #3" total`);

    expect(preservadas.passa("Saldo")).toBe("Saldo");
    expect(preservadas.passa("Nº #3")).toBe("Nº #3");
    expect(preservadas.passa("Total")).toBe("Total");
  });

  it("preserva o trecho inteiro que casa com o regex", () => {
    const preservadas = new Preservadas(String.raw`/Pág \d+ de \d+/`);

    expect(preservadas.passa("Pág 1 de 2")).toBe("Pág 1 de 2");
    expect(preservadas.passa("PÁG 1 DE 2")).toBeUndefined();
    expect(preservadas.passa("Pág 1 de 2 - Fulano")).toBeUndefined();
  });

  it("aplica as flags do regex", () => {
    const preservadas = new Preservadas(String.raw`/pág \d+ de \d+/gi`);

    expect(preservadas.passa("PÁG 1 DE 2")).toBe("PÁG 1 DE 2");
    expect(preservadas.passa("PÁG 1 DE 2")).toBe("PÁG 1 DE 2");
  });

  it("lê o regex com espaço, barra escapada e #", () => {
    const preservadas = new Preservadas(String.raw`/\d+\/\d+ #\d/ saldo`);

    expect(preservadas.passa("12/2026 #3")).toBe("12/2026 #3");
    expect(preservadas.passa("Saldo")).toBe("Saldo");
  });

  it("troca o trecho inteiro que casa com o s///", () => {
    const preservadas = new Preservadas("s/BANCO NACIONAL DE /VERTO / s/SOCIAL// s/(\\d+)\\/(\\d+)/$2\\/$1/");

    expect(preservadas.passa("BANCO NACIONAL DE ")).toBe("VERTO ");
    expect(preservadas.passa("SOCIAL")).toBe("");
    expect(preservadas.passa("12/2026")).toBe("2026/12");
    expect(preservadas.passa("BANCO NACIONAL DE FULANO")).toBeUndefined();
  });

  it("ignora a troca com caractere que a fonte não desenha", () => {
    const preservadas = new Preservadas("s/BANCO/VERTO/");

    expect(preservadas.passa("BANCO", c => c !== "V")).toBeUndefined();
    expect(preservadas.passa("BANCO", () => true)).toBe("VERTO");
  });

  it("aponta o item escrito errado e ignora só ele", () => {
    const preservadas = new Preservadas(`saldo /(abc/ s/x/y /a[/i total "frase\nsem fim`);

    expect(preservadas.erros).toEqual([
      "/(abc/: regex inválido",
      "s/x/y: barra sem fechar",
      "/a[/i: regex inválido",
      `"frase: aspas sem fechar`,
    ]);
    expect(preservadas.passa("Saldo Total")).toBe("Saldo Total");
  });

  it("aponta a flag que o regex não conhece", () => {
    expect(new Preservadas("/abc/z").erros).toEqual(["/abc/z: regex inválido"]);
  });

  it("não aponta erro na lista bem escrita", () => {
    expect(new Preservadas(`saldo "valor líquido" /\\d+/ s/a/b/ # comentário`).erros).toEqual([]);
  });
});
