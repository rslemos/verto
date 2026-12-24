import { inject } from "@angular/core";
import { Database } from "../../../../database";
import type { Texto } from "../../../../pdf/pdf";
import { mapeia } from "../../../../util/objeto";
import { gravaArquivo } from "../../../arquivo";
import { inedito } from "../../../arquivo";
import { abaixoDoRotulo } from "../../../caixa";
import type { Caixa } from "../../../caixa";
import { fracaoDeRotulos } from "../../../caixa";
import type { Rotulo } from "../../../caixa";
import { semRotulo } from "../../../caixa";
import type { Documento } from "../../../documento";
import type { DadosExtraidos } from "../../../estencil";
import type { Estencil } from "../../../estencil";
import type { Impedimento } from "../../../estencil";
import { resumo } from "../../../resumo";
import type { Resumo } from "../../../resumo";

/** O cabeçalho do informe, como lido: cada texto inteiro, com o rótulo junto do ano. */
export interface Cabecalho {
  /** "Exercício de 2027" */
  readonly exercicio: Texto | undefined;
  /** "Ano-Calendário de 2026" */
  readonly anoCalendario: Texto | undefined;
}

/** Quadro 1: a fonte pagadora. */
export interface FontePagadora {
  readonly cnpj: Texto | undefined;
  readonly nome: Texto | undefined;
}

/** Quadro 2: a pessoa física beneficiária dos rendimentos. */
export interface Beneficiario {
  readonly cpf: Texto | undefined;
  readonly nome: Texto | undefined;
  readonly natureza: Texto | undefined;
}

/** O informe de rendimentos como lido: cada valor com o texto e onde ele está no PDF. */
export interface Fisico {
  readonly cabecalho: Cabecalho;
  readonly fontePagadora: FontePagadora;
  readonly beneficiario: Beneficiario;
}

export interface DadosExtraidosInformeRendimentosBndesIn2060 extends DadosExtraidos {
  readonly estencilId: "informe-rendimentos-bndes-in2060";
  readonly resumo: Resumo<Fisico>;
  readonly fisico: Fisico;
}

// o PDF parece saído do Excel: página maior que a A4 (804 × 1138), em 2 páginas; as caixas são da amostra

/** Os textos fixos fora dos campos: o título do comprovante e os títulos dos quadros 1 a 6. */
const TITULOS: readonly Rotulo[] = [
  { texto: "Comprovante de Rendimentos Pagos e de", caixa: [440, 58, 720, 75] },
  { texto: "Imposto sobre a Renda Retido na Fonte", caixa: [440, 74, 720, 90] },
  { texto: "1. FONTE PAGADORA PESSOA JURÍDICA OU PESSOA FÍSICA", caixa: [78, 172, 420, 188] },
  { texto: "2. PESSOA FÍSICA BENEFICIÁRIA DOS RENDIMENTOS", caixa: [78, 224, 420, 240] },
  { texto: "3. RENDIMENTOS TRIBUTÁVEIS, DEDUÇÕES E IMPOSTO SOBRE A RENDA RETIDO NA FONTE", caixa: [78, 305, 600, 322] },
  { texto: "4. RENDIMENTOS ISENTOS E NÃO TRIBUTÁVEIS", caixa: [78, 428, 600, 445] },
  { texto: "5. RENDIMENTOS SUJEITOS A TRIBUTAÇÃO EXCLUSIVA (RENDIMENTO LÍQUIDO)", caixa: [78, 660, 600, 677] },
  {
    texto: "6. RENDIMENTOS RECEBIDOS ACUMULADAMENTE - Art. 12-A da Lei nº 7.713, de 1988 (sujeitos a tributação exclusiva)",
    caixa: [78, 744, 760, 760],
  },
];

/** Sem rótulo: o ano vem junto do texto fixo, no mesmo texto do PDF. */
const CABECALHO: { readonly [C in keyof Cabecalho]: Caixa } = {
  exercicio: [200, 105, 350, 122],
  anoCalendario: [480, 105, 700, 122],
};

const FONTE_PAGADORA: { readonly [C in keyof FontePagadora]: Rotulo } = {
  cnpj: { texto: "CNPJ/CPF", caixa: [78, 190, 420, 222] },
  nome: { texto: "Nome Empresarial/Nome Completo", caixa: [420, 190, 760, 222] },
};

const BENEFICIARIO: { readonly [C in keyof Beneficiario]: Rotulo } = {
  cpf: { texto: "CPF", caixa: [78, 243, 420, 273] },
  nome: { texto: "Nome completo", caixa: [420, 243, 760, 273] },
  natureza: { texto: "Natureza do Rendimento", caixa: [78, 273, 760, 304] },
};

/** Os textos fixos: os títulos e os rótulos dos campos. */
const ROTULOS: readonly Rotulo[] = [
  ...TITULOS,
  ...Object.values(FONTE_PAGADORA),
  ...Object.values(BENEFICIARIO),
];

/** O físico lido no lugar dos campos, na página 1. */
function extrai(primeira: readonly Texto[]): Fisico {
  return {
    cabecalho: mapeia(CABECALHO, caixa => semRotulo(primeira, caixa)),
    fontePagadora: mapeia(FONTE_PAGADORA, rotulo => abaixoDoRotulo(primeira, rotulo)),
    beneficiario: mapeia(BENEFICIARIO, rotulo => abaixoDoRotulo(primeira, rotulo)),
  };
}

// abaixo disso, coincidência: um PDF qualquer com "CPF" no lugar certo não é informe de rendimentos
const CONFIANCA_MINIMA = 0.5;

/** Informações extras dadas pelo usuário sobre o informe: nenhuma. */
export type ComplementoInformeRendimentosBndesIn2060 = Readonly<Record<never, never>>;

/** Informe de rendimentos do BNDES ("Comprovante de Rendimentos Pagos e de Imposto sobre a Renda Retido na Fonte"). */
export class EstencilInformeRendimentosBndesIn2060
  implements Estencil<DadosExtraidosInformeRendimentosBndesIn2060, ComplementoInformeRendimentosBndesIn2060> {
  readonly id = "informe-rendimentos-bndes-in2060" as const;
  readonly badge = { icone: "bndes.svg", alt: "BNDES", texto: "Informe de rendimentos (IN nº 2.060/2021)" };
  readonly nome = { singular: "informe de rendimentos do BNDES", plural: "informes de rendimentos do BNDES" };
  private readonly db = inject(Database);

  async tentaExtrair(documento: Documento): Promise<DadosExtraidosInformeRendimentosBndesIn2060 | undefined> {
    const pdf = await documento.comoPdf();
    if (!pdf) return undefined;
    const primeira = await pdf.textos(1);
    const confianca = fracaoDeRotulos(primeira, ROTULOS);
    if (confianca < CONFIANCA_MINIMA) return undefined;
    const fisico = extrai(primeira);
    const importado = await documento.jaImportado();
    return {
      estencilId: "informe-rendimentos-bndes-in2060", confianca, resumo: resumo(fisico), fisico,
      ...(importado && { importado }),
    };
  }

  podeSalvar(extraido: DadosExtraidosInformeRendimentosBndesIn2060): true | Impedimento {
    return inedito(extraido);
  }

  complementoInicial(): ComplementoInformeRendimentosBndesIn2060 {
    return {};
  }

  async formulario() {
    return (await import("./informe-rendimentos-in2060-form")).EstencilInformeRendimentosBndesIn2060Form;
  }

  async salva(
    documento: Documento,
    extraido: DadosExtraidosInformeRendimentosBndesIn2060,
    _complemento: ComplementoInformeRendimentosBndesIn2060,
  ): Promise<void> {
    await this.db.transaction(async tx => {
      const id = await gravaArquivo(tx, documento, extraido.estencilId);
      await tx.execute(
        "INSERT INTO arquivo_informe_rendimentos_bndes_in2060 (arquivo_id, json_extraido) VALUES ($1, $2)",
        [id, JSON.stringify(extraido)],
      );
    });
  }
}
