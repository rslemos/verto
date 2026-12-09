import type { Rotulo } from "../caixa";
import { fracaoDeRotulos } from "../caixa";
import type { Documento } from "../documento";
import type { DadosExtraidos } from "../estencil";
import type { Estencil } from "../estencil";

export interface DadosExtraidosPagamentoBndes extends DadosExtraidos {
  readonly estencilId: "pagamento-bndes";
}

// caixas do pdf2xlsx.py; as colunas da tabela são as larguras [38, 158, 40, 61, 107, 107] acumuladas a partir de 42
const ROTULOS: readonly Rotulo[] = [
  { texto: "Competência", caixa: [338, 182, 445, 210] },
  { texto: "Data Pagamento", caixa: [445, 182, 552, 210] },
  { texto: "Cód.", caixa: [42, 209, 80, 229] },
  { texto: "Descrição", caixa: [80, 209, 238, 229] },
  { texto: "Retro", caixa: [238, 209, 278, 229] },
  { texto: "Quant.", caixa: [278, 209, 339, 229] },
  { texto: "Proventos", caixa: [339, 209, 446, 229] },
  { texto: "Descontos", caixa: [446, 209, 553, 229] },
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

// abaixo disso, coincidência: um PDF qualquer com "Total" no lugar certo não é contracheque
const CONFIANCA_MINIMA = 0.5;

/** Demonstrativo de pagamento do BNDES, exceto férias, que têm outro formulário. */
export class EstencilPagamentoBndes implements Estencil<DadosExtraidosPagamentoBndes> {
  readonly id = "pagamento-bndes" as const;

  async tentaExtrair(documento: Documento): Promise<DadosExtraidosPagamentoBndes | undefined> {
    const pdf = await documento.comoPdf();
    if (!pdf) return undefined;
    const confianca = fracaoDeRotulos(await pdf.textos(1), ROTULOS);
    if (confianca < CONFIANCA_MINIMA) return undefined;
    return { estencilId: "pagamento-bndes", confianca };
  }
}
