import { inject } from "@angular/core";
import { Database } from "../../../database";
import type { Texto } from "../../../pdf/pdf";
import { mapeia } from "../../../util/objeto";
import { gravaArquivo } from "../../arquivo";
import { inedito } from "../../arquivo";
import { abaixoDoRotulo } from "../../caixa";
import type { Caixa } from "../../caixa";
import { fracaoDeRotulos } from "../../caixa";
import { linhasDaTabela } from "../../caixa";
import type { Rotulo } from "../../caixa";
import { rotulosDaTabela } from "../../caixa";
import { semRotulo } from "../../caixa";
import type { TabelaFixa } from "../../caixa";
import type { Documento } from "../../documento";
import type { DadosExtraidos } from "../../estencil";
import type { Estencil } from "../../estencil";
import type { Impedimento } from "../../estencil";
import { resumo } from "../../resumo";
import type { Resumo } from "../../resumo";
import { leData } from "../leitura";
import { gravaLiquido } from "../../../pagamento-bndes/pagamento";
import type { PagamentoLiquido } from "../../../pagamento-bndes/pagamento";
import { leTotais } from "../liquido";
import { rubricaLiquida } from "../liquido";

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

/** Uma linha da tabela de rubricas, como lida. */
export interface Rubrica {
  readonly codigo: Texto | undefined;
  readonly descricao: Texto | undefined;
  readonly quantidade: Texto | undefined;
  readonly proventos: Texto | undefined;
  readonly descontos: Texto | undefined;
}

/** Os totais da tabela de rubricas, na linha do "Total". */
export interface Totais {
  readonly proventos: Texto | undefined;
  readonly descontos: Texto | undefined;
}

/** O recibo de quitação, embaixo do comprovante: repete parte do cabeçalho e diz se o recibo já foi dado. */
export interface Recibo {
  readonly empresa: Texto | undefined;
  readonly matricula: Texto | undefined;
  readonly lotacao: Texto | undefined;
  readonly dataComunicacao: Texto | undefined;
  readonly nome: Texto | undefined;
  readonly periodoAquisitivo: Texto | undefined;
  readonly periodosConcedidos: Texto | undefined;
  /** A frase do recibo: "pendente", ou "registrado eletronicamente pelo empregado em" uma data. */
  readonly situacao: Texto | undefined;
}

/** O comprovante de férias como lido: cada valor com o texto e onde ele está no PDF. */
export interface Fisico {
  readonly cabecalho: Cabecalho;
  readonly rubricas: readonly Rubrica[];
  readonly totais: Totais;
  readonly valorLiquido: Texto | undefined;
  readonly recibo: Recibo;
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
const RUBRICAS: TabelaFixa<keyof Rubrica> = {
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

// daqui para baixo, caixas do pdf2xlsx.py

// a linha do total só tem o rótulo à esquerda; os valores, sem rótulo, são os totais
const TOTAL: Rotulo = { texto: "Total", caixa: [28, 560, 323, 584] };

const TOTAIS: { readonly [C in keyof Totais]: Caixa } = {
  proventos: [323, 560, 430, 584],
  descontos: [430, 560, 539, 584],
};

// o rótulo, à esquerda, sem acento no PDF; o valor, na coluna dos descontos
const VALOR_LIQUIDO: Rotulo = { texto: "Valor Liquido", caixa: [28, 584, 323, 615] };
const VALOR_LIQUIDO_SEM_ROTULO: Caixa = [323, 584, 539, 615];

// o recibo é das amostras: o pdf2xlsx.py não o lia

// o nome da empresa, sem rótulo, abre o recibo
const EMPRESA_DO_RECIBO: Caixa = [28, 655, 539, 680];

const QUITACAO: Rotulo = { texto: "QUITAÇÃO DE FÉRIAS", caixa: [28, 682, 539, 705] };

const RECIBO: { readonly [C in Exclude<keyof Recibo, "empresa" | "situacao">]: Rotulo } = {
  matricula: { texto: "Matricula", caixa: [28, 705, 199, 733] },
  lotacao: { texto: "Lotação", caixa: [199, 705, 368, 733] },
  dataComunicacao: { texto: "Data da Comunicação", caixa: [368, 705, 539, 733] },
  nome: { texto: "Nome", caixa: [28, 733, 539, 758] },
  periodoAquisitivo: { texto: "Período Aquisitivo", caixa: [28, 758, 199, 782] },
  periodosConcedidos: { texto: PERIODOS_CONCEDIDOS, caixa: [199, 758, 539, 782] },
};

const SITUACAO_DO_RECIBO: Caixa = [28, 782, 539, 800];

const ROTULOS: readonly Rotulo[] = [
  { texto: "Comunicação e Comprovante de Férias", caixa: [150, 36, 450, 60] },
  ...Object.values(CABECALHO),
  { texto: "COMPROVANTE DE PAGAMENTO / DESCONTOS", caixa: [28, 236, 539, 255] },
  ...rotulosDaTabela(RUBRICAS),
  TOTAL,
  VALOR_LIQUIDO,
  QUITACAO,
  ...Object.values(RECIBO),
];

// abaixo disso, coincidência: um PDF qualquer com "Total" no lugar certo não é comprovante de férias
const CONFIANCA_MINIMA = 0.5;

/** Informações extras dadas pelo usuário sobre o comprovante de férias: nenhuma. */
export type ComplementoFeriasBndes = Readonly<Record<never, never>>;

/** Comprovante de férias do BNDES ("Comunicação e Comprovante de Férias"). */
export class EstencilFeriasBndes implements Estencil<DadosExtraidosFeriasBndes, ComplementoFeriasBndes> {
  readonly id = "ferias-bndes" as const;
  readonly badge = { icone: "bndes.svg", alt: "BNDES", texto: "Férias" };
  readonly nome = { singular: "comprovante de férias do BNDES", plural: "comprovantes de férias do BNDES" };
  private readonly db = inject(Database);

  async tentaExtrair(documento: Documento): Promise<DadosExtraidosFeriasBndes | undefined> {
    const pdf = await documento.comoPdf();
    if (!pdf) return undefined;
    const textos = await pdf.textos(1);
    const confianca = fracaoDeRotulos(textos, ROTULOS);
    if (confianca < CONFIANCA_MINIMA) return undefined;
    const fisico: Fisico = {
      cabecalho: mapeia(CABECALHO, rotulo => abaixoDoRotulo(textos, rotulo)),
      rubricas: linhasDaTabela(textos, RUBRICAS),
      totais: mapeia(TOTAIS, caixa => semRotulo(textos, caixa)),
      valorLiquido: semRotulo(textos, VALOR_LIQUIDO_SEM_ROTULO),
      recibo: {
        empresa: semRotulo(textos, EMPRESA_DO_RECIBO),
        ...mapeia(RECIBO, rotulo => abaixoDoRotulo(textos, rotulo)),
        situacao: semRotulo(textos, SITUACAO_DO_RECIBO),
      },
    };
    const importado = await documento.jaImportado();
    return { estencilId: "ferias-bndes", confianca, resumo: resumo(fisico), fisico, ...(importado && { importado }) };
  }

  podeSalvar(extraido: DadosExtraidosFeriasBndes): true | Impedimento {
    return inedito(extraido);
  }

  complementoInicial(): ComplementoFeriasBndes {
    return {};
  }

  async formulario() {
    return (await import("./ferias-form")).EstencilFeriasBndesForm;
  }

  async salva(
    documento: Documento,
    extraido: DadosExtraidosFeriasBndes,
    _complemento: ComplementoFeriasBndes,
  ): Promise<void> {
    await this.db.transaction(async tx => {
      const id = await gravaArquivo(tx, documento, extraido.estencilId);
      await tx.execute(
        "INSERT INTO arquivo_ferias_bndes (arquivo_id, json_extraido) VALUES ($1, $2)",
        [id, JSON.stringify(extraido)],
      );
      await gravaLiquido(tx, liquido(extraido));
    });
  }
}

function liquido({ resumo }: DadosExtraidosFeriasBndes): PagamentoLiquido {
  return {
    tipo: "ferias",
    dataCredito: leData(resumo.cabecalho.dataCredito),
    competencia: undefined,
    rubricas: resumo.rubricas.flatMap((rubrica, indice) => rubricaLiquida(rubrica, indice + 1) ?? []),
    totais: leTotais({
      "proventos": resumo.totais.proventos,
      "descontos": resumo.totais.descontos,
      "liquido": resumo.valorLiquido,
    }),
  };
}
