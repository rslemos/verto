import type { CampoDoInforme } from "../../../../informe-rendimentos-irpf/campo";
import type { Resumo } from "../../../resumo";
import type { DadosExtraidosInformeRendimentos } from "../informe-rendimentos";
import { EstencilInformeRendimentos } from "../informe-rendimentos";
import type { Fisico } from "../informe-rendimentos";
import type { Modelo } from "../modelo";
import { MODELO_EXCEL } from "./modelo-excel";
import { MODELO_SAP } from "./modelo-sap";

/** Quadro 4: os itens sem descrição, que mudam de um leiaute da Receita para outro. */
export type ItemDeIsentosIn2060 =
  | "aposentadoria65Anos" | "decimoTerceiroDaAposentadoria65Anos" | "diariasEAjudasDeCusto" | "molestiaGrave"
  | "lucrosEDividendos" | "microempresa" | "indenizacoes" | "jurosDeMora";

export type DadosExtraidosInformeRendimentosBndesIn2060 =
  DadosExtraidosInformeRendimentos<"informe-rendimentos-bndes-in2060", ItemDeIsentosIn2060>;

/**
 * Informe de rendimentos do BNDES ("Comprovante de Rendimentos Pagos e de Imposto sobre a Renda Retido na Fonte") no
 * leiaute da IN RFB nº 2.060/2021.
 */
export class EstencilInformeRendimentosBndesIn2060
  extends EstencilInformeRendimentos<"informe-rendimentos-bndes-in2060", ItemDeIsentosIn2060> {
  readonly id = "informe-rendimentos-bndes-in2060";
  readonly badge = { icone: "bndes.svg", alt: "BNDES", texto: "Informe de rendimentos (IN nº 2.060/2021)" };
  protected readonly modelos: readonly Modelo<ItemDeIsentosIn2060>[] = [MODELO_EXCEL, MODELO_SAP];
  protected readonly tabela = "arquivo_informe_rendimentos_bndes_in2060";

  async formulario() {
    return (await import("./informe-rendimentos-in2060-form")).EstencilInformeRendimentosBndesIn2060Form;
  }

  protected campos(
    { tributaveis: t, isentos: i, exclusivos: e }: Resumo<Fisico<ItemDeIsentosIn2060>>,
  ): readonly (readonly [CampoDoInforme, string | null])[] {
    return [
      ["tributaveis.totalDosRendimentos", t.totalDosRendimentos],
      ["tributaveis.previdenciaOficial", t.previdenciaOficial],
      ["tributaveis.previdenciaComplementar", t.previdenciaComplementar],
      ["tributaveis.pensaoAlimenticia", t.pensaoAlimenticia],
      ["tributaveis.impostoRetido", t.impostoRetido],
      // o 4.1 deste leiaute é "exceto a parcela isenta do 13º", que virou o 4.2
      ["isentos.aposentadoria65AnosSemDecimoTerceiro", i.aposentadoria65Anos],
      ["isentos.decimoTerceiroDaAposentadoria65Anos", i.decimoTerceiroDaAposentadoria65Anos],
      ["isentos.diariasEAjudasDeCusto", i.diariasEAjudasDeCusto],
      ["isentos.molestiaGrave", i.molestiaGrave],
      ["isentos.lucrosEDividendos", i.lucrosEDividendos],
      ["isentos.microempresa", i.microempresa],
      ["isentos.indenizacoes", i.indenizacoes],
      ["isentos.jurosDeMora", i.jurosDeMora],
      ["isentos.outros", i.outros],
      ["exclusivos.decimoTerceiro", e.decimoTerceiro],
      ["exclusivos.impostoRetidoSobreODecimoTerceiro", e.impostoRetidoSobreODecimoTerceiro],
      ["exclusivos.outros", e.outros],
    ];
  }
}
