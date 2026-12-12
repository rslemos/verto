import type { Texto } from "../../pdf/pdf";
import { mapeia } from "../../util/objeto";
import { abaixoDoRotulo } from "../caixa";
import { fracaoDeRotulos } from "../caixa";
import type { Rotulo } from "../caixa";
import { rotulosDaTabela } from "../caixa";
import type { TabelaFixa } from "../caixa";
import type { Documento } from "../documento";
import type { DadosExtraidos } from "../estencil";
import type { Estencil } from "../estencil";
import { resumo } from "../resumo";
import type { Resumo } from "../resumo";

/** Cada campo do cabeçalho do comprovante, como lido: o texto e onde ele está no PDF. */
export interface Cabecalho {
  readonly dataEmissao: Texto | undefined;
  readonly empresa: Texto | undefined;
  readonly pagina: Texto | undefined;
  readonly nome: Texto | undefined;
  readonly matricula: Texto | undefined;
  readonly lotacao: Texto | undefined;
  readonly cargo: Texto | undefined;
  readonly plano: Texto | undefined;
  readonly funcao: Texto | undefined;
  readonly banco: Texto | undefined;
  readonly conta: Texto | undefined;
  readonly dataCredito: Texto | undefined;
  readonly periodoAquisitivo: Texto | undefined;
  readonly periodosConcedidos: Texto | undefined;
}

/** O comprovante de férias como lido: cada valor com o texto e onde ele está no PDF. */
export interface Fisico {
  readonly cabecalho: Cabecalho;
}

export interface DadosExtraidosFeriasBndes extends DadosExtraidos {
  readonly estencilId: "ferias-bndes";
  readonly resumo: Resumo<Fisico>;
  readonly fisico: Fisico;
}

// os comprovantes antigos dizem "Período Concedido", no singular
const PERIODOS_CONCEDIDOS = ["Período(s) Concedido(s)", "Período Concedido"];

// todos com o rótulo em cima; Data Crédito e os períodos são do pdf2xlsx.py, os outros das amostras
const CABECALHO: { readonly [C in keyof Cabecalho]: Rotulo } = {
  dataEmissao: { texto: "Data Emissão", caixa: [450, 36, 539, 64] },
  empresa: { texto: "Empresa", caixa: [28, 64, 499, 95] },
  pagina: { texto: "Pág", caixa: [499, 64, 539, 95] },
  nome: { texto: "Nome", caixa: [28, 95, 539, 123] },
  matricula: { texto: "Matricula", caixa: [28, 123, 283, 151] },
  lotacao: { texto: "Lotação", caixa: [283, 123, 539, 151] },
  cargo: { texto: "Cargo", caixa: [28, 151, 199, 179] },
  plano: { texto: "Plano/Nivel/Faixa/Grau", caixa: [199, 151, 368, 179] },
  funcao: { texto: "Função", caixa: [368, 151, 539, 179] },
  banco: { texto: "Banco", caixa: [28, 179, 199, 207] },
  conta: { texto: "Conta", caixa: [199, 179, 368, 207] },
  dataCredito: { texto: "Data Crédito", caixa: [368, 179, 539, 207] },
  periodoAquisitivo: { texto: "Período Aquisitivo", caixa: [28, 207, 199, 236] },
  periodosConcedidos: { texto: PERIODOS_CONCEDIDOS, caixa: [199, 207, 539, 236] },
};

// a TabelaFerias do pdf2xlsx.py: as colunas são as larguras [67, 159, 69, 107, 107] acumuladas a partir de 28; as
// linhas, [21, *[14.2] * 20, 24] a partir de 255 (cabeçalho, 20 linhas de dados, total)
const RUBRICAS: TabelaFixa<"codigo" | "descricao" | "quantidade" | "proventos" | "descontos"> = {
  colunas: {
    codigo: { rotulo: "Cód.", x0: 28, x1: 95 },
    descricao: { rotulo: "Descrição", x0: 95, x1: 254 },
    quantidade: { rotulo: "Quant.", x0: 254, x1: 323 },
    proventos: { rotulo: "Proventos", x0: 323, x1: 430 },
    descontos: { rotulo: "Descontos", x0: 430, x1: 537 },
  },
  cabecalho: { topo: 255, base: 276 },
  linhas: { topo: 276, altura: 14.2, quantidade: 20 },
};

const ROTULOS: readonly Rotulo[] = [
  { texto: "Comunicação e Comprovante de Férias", caixa: [150, 36, 450, 60] },
  ...Object.values(CABECALHO),
  { texto: "COMPROVANTE DE PAGAMENTO / DESCONTOS", caixa: [28, 236, 539, 255] },
  ...rotulosDaTabela(RUBRICAS),
  { texto: "Total", caixa: [28, 560, 323, 584] },
  { texto: "Valor Liquido", caixa: [28, 584, 323, 615] },
  { texto: "QUITAÇÃO DE FÉRIAS", caixa: [28, 682, 539, 705] },
  { texto: "Matricula", caixa: [28, 705, 199, 733] },
  { texto: "Lotação", caixa: [199, 705, 368, 733] },
  { texto: "Data da Comunicação", caixa: [368, 705, 539, 733] },
  { texto: "Nome", caixa: [28, 733, 539, 758] },
  { texto: "Período Aquisitivo", caixa: [28, 758, 199, 782] },
  { texto: PERIODOS_CONCEDIDOS, caixa: [199, 758, 539, 782] },
];

// abaixo disso, coincidência: um PDF qualquer com "Total" no lugar certo não é comprovante de férias
const CONFIANCA_MINIMA = 0.5;

/** Comprovante de férias do BNDES ("Comunicação e Comprovante de Férias"). */
export class EstencilFeriasBndes implements Estencil<DadosExtraidosFeriasBndes> {
  readonly id = "ferias-bndes" as const;

  async tentaExtrair(documento: Documento): Promise<DadosExtraidosFeriasBndes | undefined> {
    const pdf = await documento.comoPdf();
    if (!pdf) return undefined;
    const textos = await pdf.textos(1);
    const confianca = fracaoDeRotulos(textos, ROTULOS);
    if (confianca < CONFIANCA_MINIMA) return undefined;
    const fisico: Fisico = {
      cabecalho: mapeia(CABECALHO, rotulo => abaixoDoRotulo(textos, rotulo)),
    };
    return { estencilId: "ferias-bndes", confianca, resumo: resumo(fisico), fisico };
  }
}
