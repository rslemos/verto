import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Preservadas } from "./preservadas";

/** O que sai do trecho, com cada pedaço que vai para o falso entre colchetes. */
function sai(preservadas: Preservadas, trecho: string, desenha?: (caractere: string) => boolean): string | undefined {
  return preservadas.passa(trecho, desenha)?.map(p => "passa" in p ? p.passa : `[${p.ofusca}]`).join("");
}

describe("preservadas", () => {
  it("compara sem pontuação", () => {
    const preservadas = new Preservadas("saldo: r");

    expect(sai(preservadas, "Saldo R$")).toBe("Saldo R$");
  });

  it("não diferencia maiúsculas no que foi escrito só em minúsculas", () => {
    const preservadas = new Preservadas(`disponível "valor líquido"`);

    expect(sai(preservadas, "DISPONÍVEL")).toBe("DISPONÍVEL");
    expect(sai(preservadas, "Valor Líquido")).toBe("Valor Líquido");
  });

  it("diferencia maiúsculas no que foi escrito com alguma maiúscula", () => {
    const preservadas = new Preservadas(`Nome "Valor Líquido"`);

    expect(sai(preservadas, "Nome")).toBe("Nome");
    expect(sai(preservadas, "NOME")).toBeUndefined();
    expect(sai(preservadas, "Valor Líquido")).toBe("Valor Líquido");
    expect(sai(preservadas, "VALOR LÍQUIDO")).toBeUndefined();
  });

  it("lê palavras separadas por qualquer espaço, ignorando o que sobra vazio", () => {
    const preservadas = new Preservadas("  saldo\tr$\n\ntotal: -- ");

    expect(sai(preservadas, "Saldo R$ Total")).toBe("Saldo R$ Total");
    expect(sai(preservadas, "Saldo Final")).toBeUndefined();
  });

  it("preserva o trecho só quando todas as palavras dele estão na whitelist", () => {
    const preservadas = new Preservadas("data de crédito do");

    expect(sai(preservadas, "Data de Crédito:")).toBe("Data de Crédito:");
    expect(sai(preservadas, "Banco do Brasil")).toBeUndefined();
  });

  it("ignora palavra só de pontuação e não preserva trecho sem palavra", () => {
    const preservadas = new Preservadas("data crédito");

    expect(sai(preservadas, "Data - Crédito")).toBe("Data - Crédito");
    expect(sai(preservadas, "--")).toBeUndefined();
  });

  it("preserva o trecho que é a frase entre aspas inteira", () => {
    const preservadas = new Preservadas(`"valor líquido"`);

    expect(sai(preservadas, "VALOR LÍQUIDO:")).toBe("VALOR LÍQUIDO:");
    expect(sai(preservadas, "Valor")).toBeUndefined();
    expect(sai(preservadas, "Valor Líquido Total")).toBeUndefined();
  });

  it("aceita frase e palavras soltas na mesma lista", () => {
    const preservadas = new Preservadas(`"banco do brasil" saldo`);

    expect(sai(preservadas, "Banco do Brasil")).toBe("Banco do Brasil");
    expect(sai(preservadas, "Saldo")).toBe("Saldo");
    expect(sai(preservadas, "Banco")).toBeUndefined();
  });

  it("ignora do # até o fim da linha", () => {
    const preservadas = new Preservadas("saldo # total do mês\n# banco\nlíquido");

    expect(sai(preservadas, "Saldo Líquido")).toBe("Saldo Líquido");
    expect(sai(preservadas, "Total")).toBeUndefined();
    expect(sai(preservadas, "Banco")).toBeUndefined();
  });

  it("trata o # como caractere quando ele não começa um item", () => {
    const preservadas = new Preservadas(`item#3 saldo "nº #3" total`);

    expect(sai(preservadas, "Saldo")).toBe("Saldo");
    expect(sai(preservadas, "Nº #3")).toBe("Nº #3");
    expect(sai(preservadas, "Total")).toBe("Total");
  });

  it("preserva o trecho inteiro que casa com o regex", () => {
    const preservadas = new Preservadas(String.raw`/Pág \d+ de \d+/`);

    expect(sai(preservadas, "Pág 1 de 2")).toBe("Pág 1 de 2");
    expect(sai(preservadas, "PÁG 1 DE 2")).toBeUndefined();
    expect(sai(preservadas, "Pág 1 de 2 - Fulano")).toBeUndefined();
  });

  it("aplica as flags do regex", () => {
    const preservadas = new Preservadas(String.raw`/pág \d+ de \d+/gi`);

    expect(sai(preservadas, "PÁG 1 DE 2")).toBe("PÁG 1 DE 2");
    expect(sai(preservadas, "PÁG 1 DE 2")).toBe("PÁG 1 DE 2");
  });

  it("lê o regex com espaço, barra escapada e #", () => {
    const preservadas = new Preservadas(String.raw`/\d+\/\d+ #\d/ saldo`);

    expect(sai(preservadas, "12/2026 #3")).toBe("12/2026 #3");
    expect(sai(preservadas, "Saldo")).toBe("Saldo");
  });

  it("deixa passar só o que os grupos de captura pegam", () => {
    const preservadas = new Preservadas(String.raw`/(Base INSS) +[\d.,]+/ /(?<rotulo>Total):(?:\d+)/`);

    expect(sai(preservadas, "Base INSS     0,00")).toBe("Base INSS     [0,00]");
    expect(sai(preservadas, "Total:12")).toBe("Total[:12]");
  });

  it("deixa fora do falso os espaços nas pontas do que não foi capturado", () => {
    const preservadas = new Preservadas(String.raw`/(Total) *[\d,]+ *(=)/`);

    expect(preservadas.passa("Total  1,23 =")).toEqual([{ passa: "Total" }, { passa: "  " }, { ofusca: "1,23" }, { passa: " " }, { passa: "=" }]);
  });

  it("junta grupos de captura encaixados ou vizinhos", () => {
    const preservadas = new Preservadas(String.raw`/((A)B)(C)-(D)?(\d)/`);

    expect(sai(preservadas, "ABC-1")).toBe("ABC[-]1");
  });

  it("troca o trecho inteiro que casa com o s///", () => {
    const preservadas = new Preservadas("s/BANCO NACIONAL DE /VERTO / s/SOCIAL// s/(\\d+)\\/(\\d+)/$2\\/$1/");

    expect(sai(preservadas, "BANCO NACIONAL DE ")).toBe("VERTO ");
    expect(sai(preservadas, "SOCIAL")).toBe("");
    expect(sai(preservadas, "12/2026")).toBe("2026/12");
    expect(sai(preservadas, "BANCO NACIONAL DE FULANO")).toBeUndefined();
  });

  it("ignora a troca com caractere que a fonte não desenha", () => {
    const preservadas = new Preservadas("s/BANCO/VERTO/");

    expect(sai(preservadas, "BANCO", c => c !== "V")).toBeUndefined();
    expect(sai(preservadas, "BANCO", () => true)).toBe("VERTO");
  });

  it("aponta o item escrito errado e ignora só ele", () => {
    const preservadas = new Preservadas(`saldo /(abc/ s/x/y /a[/i total "frase\nsem fim`);

    expect(preservadas.erros).toEqual([
      "/(abc/: regex inválido",
      "s/x/y: barra sem fechar",
      "/a[/i: regex inválido",
      `"frase: aspas sem fechar`,
    ]);
    expect(sai(preservadas, "Saldo Total")).toBe("Saldo Total");
  });

  it("aponta a flag que o regex não conhece", () => {
    expect(new Preservadas("/abc/z").erros).toEqual(["/abc/z: regex inválido"]);
  });

  it("não aponta erro na lista bem escrita", () => {
    expect(new Preservadas(`saldo "valor líquido" /\\d+/ s/a/b/ # comentário`).erros).toEqual([]);
  });
});
