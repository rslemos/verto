import type { Texto } from "../../pdf/pdf";
import { mapeia } from "../../util/objeto";
import { abaixoDoRotulo } from "../caixa";
import { linhasDaTabela } from "../caixa";
import type { Rotulo } from "../caixa";
import { fracaoDeRotulos } from "../caixa";
import { rotulosDaTabela } from "../caixa";
import type { TabelaFixa } from "../caixa";
import type { Documento } from "../documento";
import type { DadosExtraidos } from "../estencil";
import type { Estencil } from "../estencil";

/** Cada campo do cabeçalho, como lido: o texto e onde ele está no PDF. */
export interface Cabecalho {
  readonly empresa: Texto | undefined;
  readonly cnpj: Texto | undefined;
  readonly pagina: Texto | undefined;
  readonly predio: Texto | undefined;
  readonly lotacao: Texto | undefined;
  readonly plano: Texto | undefined;
  readonly matricula: Texto | undefined;
  readonly nome: Texto | undefined;
  readonly cargo: Texto | undefined;
  readonly funcao: Texto | undefined;
  readonly admissao: Texto | undefined;
  readonly dependentesIr: Texto | undefined;
  readonly banco: Texto | undefined;
  readonly agencia: Texto | undefined;
  readonly conta: Texto | undefined;
  readonly competencia: Texto | undefined;
  readonly dataPagamento: Texto | undefined;
}

/** Uma linha da tabela de rubricas, como lida. */
export interface Rubrica {
  readonly codigo: Texto | undefined;
  readonly descricao: Texto | undefined;
  readonly retro: Texto | undefined;
  readonly quantidade: Texto | undefined;
  readonly proventos: Texto | undefined;
  readonly descontos: Texto | undefined;
}

export interface DadosExtraidosPagamentoBndes extends DadosExtraidos {
  readonly estencilId: "pagamento-bndes";
  readonly cabecalho: Cabecalho;
  readonly rubricas: readonly Rubrica[];
}

// todos com o rótulo em cima; Competência e Data Pagamento são do pdf2xlsx.py, os outros das linhas da página
const CABECALHO: { readonly [C in keyof Cabecalho]: Rotulo } = {
  empresa: { texto: "Empresa", caixa: [157.5, 68, 409, 96.5] },
  cnpj: { texto: "CNPJ", caixa: [409, 68, 500.5, 96.5] },
  pagina: { texto: "Pág", caixa: [500.5, 68, 553, 96.5] },
  predio: { texto: "Prédio", caixa: [42.5, 96.5, 157.5, 125] },
  lotacao: { texto: "Lotação", caixa: [157.5, 96.5, 380.5, 125] },
  plano: { texto: "Plano/Nivel/Faixa/Grau", caixa: [380.5, 96.5, 553, 125] },
  matricula: { texto: "Matricula", caixa: [42.5, 125, 157.5, 153] },
  nome: { texto: "Nome", caixa: [157.5, 125, 553, 153] },
  cargo: { texto: "Cargo", caixa: [42.5, 153, 238, 181.5] },
  funcao: { texto: "Função", caixa: [238, 153, 445.5, 181.5] },
  admissao: { texto: "Admissão", caixa: [445.5, 153, 502, 181.5] },
  dependentesIr: { texto: "Dep. IR", caixa: [502, 153, 553, 181.5] },
  banco: { texto: "Banco", caixa: [42.5, 181.5, 167, 210] },
  agencia: { texto: "Agência", caixa: [167, 181.5, 238, 210] },
  conta: { texto: "Conta", caixa: [238, 181.5, 338, 210] },
  competencia: { texto: "Competência", caixa: [338, 182, 445, 210] },
  dataPagamento: { texto: "Data Pagamento", caixa: [445, 182, 552, 210] },
};

// a TabelaPadrao do pdf2xlsx.py: as colunas são as larguras [38, 158, 40, 61, 107, 107] acumuladas a partir de 42; as
// linhas, [20, 1, *[14] * 22, 2, 22] a partir de 209 (cabeçalho, fio, 22 linhas de dados, fio, total)
const RUBRICAS: TabelaFixa<keyof Rubrica> = {
  colunas: {
    codigo: { rotulo: "Cód.", x0: 42, x1: 80 },
    descricao: { rotulo: "Descrição", x0: 80, x1: 238 },
    retro: { rotulo: "Retro", x0: 238, x1: 278 },
    quantidade: { rotulo: "Quant.", x0: 278, x1: 339 },
    proventos: { rotulo: "Proventos", x0: 339, x1: 446 },
    descontos: { rotulo: "Descontos", x0: 446, x1: 553 },
  },
  cabecalho: { topo: 209, base: 229 },
  linhas: { topo: 230, altura: 14, quantidade: 22 },
};

// rótulos dos campos que ainda não são extraídos; caixas do pdf2xlsx.py
const OUTROS_ROTULOS: readonly Rotulo[] = [
  { texto: "Total", caixa: [42, 540, 339, 562] },
  { texto: "Prev do Próx Adto de Salário", caixa: [43, 560, 193, 595] },
  { texto: "Rem. Contratual", caixa: [193, 560, 338, 595] },
  { texto: "FGTS a depositar", caixa: [338, 560, 445, 595] },
  { texto: "Pagamento Líquido", caixa: [445, 560, 552, 595] },
  { texto: "Base IR", caixa: [43, 605, 145, 643] },
  { texto: "Base INSS", caixa: [145, 605, 247, 643] },
  { texto: "Base FGTS", caixa: [247, 605, 349, 643] },
  { texto: "Base Associações", caixa: [349, 605, 451, 643] },
  { texto: "Base FAPES", caixa: [451, 605, 553, 643] },
];

const ROTULOS: readonly Rotulo[] = [...Object.values(CABECALHO), ...rotulosDaTabela(RUBRICAS), ...OUTROS_ROTULOS];

// abaixo disso, coincidência: um PDF qualquer com "Total" no lugar certo não é contracheque
const CONFIANCA_MINIMA = 0.5;

/** Demonstrativo de pagamento do BNDES, exceto férias, que têm outro formulário. */
export class EstencilPagamentoBndes implements Estencil<DadosExtraidosPagamentoBndes> {
  readonly id = "pagamento-bndes" as const;

  async tentaExtrair(documento: Documento): Promise<DadosExtraidosPagamentoBndes | undefined> {
    const pdf = await documento.comoPdf();
    if (!pdf) return undefined;
    const textos = await pdf.textos(1);
    const confianca = fracaoDeRotulos(textos, ROTULOS);
    if (confianca < CONFIANCA_MINIMA) return undefined;
    const paginas = [textos];
    for (let pagina = 2; pagina <= pdf.paginas; pagina++) paginas.push(await pdf.textos(pagina));
    return {
      estencilId: "pagamento-bndes",
      confianca,
      cabecalho: mapeia(CABECALHO, rotulo => abaixoDoRotulo(textos, rotulo)),
      // a tabela continua de uma página para a outra
      rubricas: paginas.flatMap(textosDaPagina => linhasDaTabela(textosDaPagina, RUBRICAS)),
    };
  }
}
