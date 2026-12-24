import { inject } from "@angular/core";
import { Database } from "../../../database";
import type { Texto } from "../../../pdf/pdf";
import { mapeia } from "../../../util/objeto";
import { gravaArquivo } from "../../arquivo";
import { inedito } from "../../arquivo";
import { abaixoDoRotulo } from "../../caixa";
import type { Caixa } from "../../caixa";
import { linhasDaTabela } from "../../caixa";
import type { Rotulo } from "../../caixa";
import { fracaoDeRotulos } from "../../caixa";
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
import { leValor } from "../leitura";
import { gravaLiquido } from "../../../pagamento-bndes/pagamento";
import type { PagamentoLiquido } from "../../../pagamento-bndes/pagamento";
import type { TipoDoPagamento } from "../../../pagamento-bndes/pagamento";
import type { RubricaLiquida } from "../../../pagamento-bndes/pagamento";
import { leTotais } from "../liquido";
import type { TipoDePagamento } from "./tipo-pagamento";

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

/** Os totais da tabela de rubricas, na linha do "Total". */
export interface Totais {
  readonly proventos: Texto | undefined;
  readonly descontos: Texto | undefined;
}

/** A linha logo abaixo da tabela. */
export interface Previsoes {
  readonly proximoAdiantamento: Texto | undefined;
  readonly remuneracaoContratual: Texto | undefined;
  readonly fgtsADepositar: Texto | undefined;
  readonly pagamentoLiquido: Texto | undefined;
}

/** As bases de cálculo, no quadro de baixo. */
export interface Bases {
  readonly ir: Texto | undefined;
  readonly inss: Texto | undefined;
  readonly fgts: Texto | undefined;
  readonly associacoes: Texto | undefined;
  readonly fapes: Texto | undefined;
}

/** O contracheque como lido: cada valor com o texto e onde ele está no PDF. */
export interface Fisico {
  readonly cabecalho: Cabecalho;
  readonly rubricas: readonly Rubrica[];
  readonly totais: Totais;
  readonly previsoes: Previsoes;
  readonly bases: Bases;
}

export interface DadosExtraidosPagamentoBndes extends DadosExtraidos {
  readonly estencilId: "pagamento-bndes";
  readonly resumo: Resumo<Fisico>;
  readonly fisico: Fisico;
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

// daqui para baixo, caixas do pdf2xlsx.py

// a linha do total só tem o rótulo à esquerda; os valores, sem rótulo, são os totais
const TOTAL: Rotulo = { texto: "Total", caixa: [42, 540, 339, 562] };

const TOTAIS: { readonly [C in keyof Totais]: Caixa } = {
  proventos: [339, 540, 446, 562],
  descontos: [446, 540, 553, 562],
};

const PREVISOES: { readonly [C in keyof Previsoes]: Rotulo } = {
  proximoAdiantamento: { texto: "Prev do Próx Adto de Salário", caixa: [43, 560, 193, 595] },
  remuneracaoContratual: { texto: "Rem. Contratual", caixa: [193, 560, 338, 595] },
  fgtsADepositar: { texto: "FGTS a depositar", caixa: [338, 560, 445, 595] },
  pagamentoLiquido: { texto: "Pagamento Líquido", caixa: [445, 560, 552, 595] },
};

// o pdf2xlsx.py lia INSS e FGTS com o rótulo à esquerda, mas nas amostras todos estão com o rótulo em cima
const BASES: { readonly [C in keyof Bases]: Rotulo } = {
  ir: { texto: "Base IR", caixa: [43, 605, 145, 643] },
  inss: { texto: "Base INSS", caixa: [145, 605, 247, 643] },
  fgts: { texto: "Base FGTS", caixa: [247, 605, 349, 643] },
  associacoes: { texto: "Base Associações", caixa: [349, 605, 451, 643] },
  fapes: { texto: "Base FAPES", caixa: [451, 605, 553, 643] },
};

const ROTULOS: readonly Rotulo[] = [
  ...Object.values(CABECALHO),
  ...rotulosDaTabela(RUBRICAS),
  TOTAL,
  ...Object.values(PREVISOES),
  ...Object.values(BASES),
];

// abaixo disso, coincidência: um PDF qualquer com "Total" no lugar certo não é contracheque
const CONFIANCA_MINIMA = 0.5;

/** Informações extras dadas pelo usuário sobre o contracheque: o tipo do pagamento (ausente no PDF). */
export interface ComplementoPagamentoBndes {
  readonly tipo: TipoDePagamento | undefined;
}

/** Demonstrativo de pagamento do BNDES, exceto férias, que têm outro formulário. */
export class EstencilPagamentoBndes implements Estencil<DadosExtraidosPagamentoBndes, ComplementoPagamentoBndes> {
  readonly id = "pagamento-bndes" as const;
  readonly badge = { icone: "bndes.svg", alt: "BNDES", texto: "Pagamento" };
  readonly nome = { singular: "pagamento do BNDES", plural: "pagamentos do BNDES" };
  private readonly db = inject(Database);

  async tentaExtrair(documento: Documento): Promise<DadosExtraidosPagamentoBndes | undefined> {
    const pdf = await documento.comoPdf();
    if (!pdf) return undefined;
    const textos = await pdf.textos(1);
    const confianca = fracaoDeRotulos(textos, ROTULOS);
    if (confianca < CONFIANCA_MINIMA) return undefined;
    const paginas = [textos];
    for (let pagina = 2; pagina <= pdf.paginas; pagina++) paginas.push(await pdf.textos(pagina));
    const fisico: Fisico = {
      cabecalho: mapeia(CABECALHO, rotulo => abaixoDoRotulo(textos, rotulo)),
      // a tabela continua de uma página para a outra
      rubricas: paginas.flatMap(textosDaPagina => linhasDaTabela(textosDaPagina, RUBRICAS)),
      totais: mapeia(TOTAIS, caixa => semRotulo(textos, caixa)),
      previsoes: mapeia(PREVISOES, rotulo => abaixoDoRotulo(textos, rotulo)),
      bases: mapeia(BASES, rotulo => abaixoDoRotulo(textos, rotulo)),
    };
    const importado = await documento.jaImportado();
    return { estencilId: "pagamento-bndes", confianca, resumo: resumo(fisico), fisico, ...(importado && { importado }) };
  }

  podeSalvar(extraido: DadosExtraidosPagamentoBndes): true | Impedimento {
    return inedito(extraido);
  }

  complementoInicial(): ComplementoPagamentoBndes {
    return { tipo: undefined };
  }

  async formulario() {
    return (await import("./pagamento-form")).EstencilPagamentoBndesForm;
  }

  async salva(
    documento: Documento,
    extraido: DadosExtraidosPagamentoBndes,
    { tipo }: ComplementoPagamentoBndes,
  ): Promise<void> {
    await this.db.transaction(async tx => {
      const id = await gravaArquivo(tx, documento, extraido.estencilId);
      await tx.execute(
        "INSERT INTO arquivo_pagamento_bndes (arquivo_id, tipo, json_extraido) VALUES ($1, $2, $3)",
        [id, tipo ?? null, JSON.stringify(extraido)],
      );
      await gravaLiquido(tx, liquido(extraido, tipo));
    });
  }
}

function liquido({ resumo }: DadosExtraidosPagamentoBndes, tipo: TipoDePagamento | undefined): PagamentoLiquido {
  return {
    tipo: tipo === undefined ? undefined : tipoDoPagamento(tipo),
    dataCredito: leData(resumo.cabecalho.dataPagamento),
    competencia: leData(resumo.cabecalho.competencia),
    rubricas: resumo.rubricas.flatMap((rubrica, indice) => rubricaLiquida(rubrica, indice + 1) ?? []),
    totais: leTotais({
      "proventos": resumo.totais.proventos,
      "descontos": resumo.totais.descontos,
      "liquido": resumo.previsoes.pagamentoLiquido,
      "proximo-adiantamento": resumo.previsoes.proximoAdiantamento,
      "remuneracao-contratual": resumo.previsoes.remuneracaoContratual,
      "fgts-a-depositar": resumo.previsoes.fgtsADepositar,
      "base-ir": resumo.bases.ir,
      "base-inss": resumo.bases.inss,
      "base-fgts": resumo.bases.fgts,
      "base-associacoes": resumo.bases.associacoes,
      "base-fapes": resumo.bases.fapes,
    }),
  };
}

/** A rubrica com o valor com sinal; `undefined` se a linha não tem provento nem desconto. */
function rubricaLiquida(rubrica: Resumo<Rubrica>, linha: number): RubricaLiquida | undefined {
  if (rubrica.proventos === null && rubrica.descontos === null) return undefined;
  if (rubrica.codigo === null) throw new Error(`Rubrica sem código na linha ${linha}`);
  return {
    linha,
    codigo: rubrica.codigo,
    descricao: rubrica.descricao ?? undefined,
    quantidade: rubrica.quantidade === null ? undefined : leValor(rubrica.quantidade),
    valor: (rubrica.proventos === null ? 0n : leValor(rubrica.proventos))
      - (rubrica.descontos === null ? 0n : leValor(rubrica.descontos)),
  };
}

/** O complemento dado pelo usuário, traduzido na classificação do pagamento líquido. */
function tipoDoPagamento(tipo: TipoDePagamento): TipoDoPagamento {
  switch (tipo) {
    case "mensal": return "mensal";
    case "adiantamento": return "adiantamento";
    case "13-1a-parcela": return "decimo-terceiro";
    case "13": return "decimo-terceiro";
    case "13-diferenca": return "decimo-terceiro";
    case "plr": return "plr";
    case "gratificacao": return "outros";
  }
}
