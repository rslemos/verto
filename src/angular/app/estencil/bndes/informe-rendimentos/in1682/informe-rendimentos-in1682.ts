import type { CampoDoInforme } from "../../../../informe-rendimentos-irpf/campo";
import type { Resumo } from "../../../resumo";
import type { DadosExtraidosInformeRendimentos } from "../informe-rendimentos";
import { EstencilInformeRendimentos } from "../informe-rendimentos";
import type { Fisico } from "../informe-rendimentos";
import type { Modelo } from "../modelo";
import { MODELO_SAP } from "./modelo-sap";

/**
 * Quadro 4: os itens sem descrição. Comparado com o leiaute da IN 2.060/2021, faltam a parcela isenta do 13º da
 * aposentadoria e os juros de mora.
 */
export type ItemDeIsentosIn1682 =
  | "aposentadoria65Anos" | "diariasEAjudasDeCusto" | "molestiaGrave" | "lucrosEDividendos" | "microempresa"
  | "indenizacoes";

export type DadosExtraidosInformeRendimentosBndesIn1682 =
  DadosExtraidosInformeRendimentos<"informe-rendimentos-bndes-in1682", ItemDeIsentosIn1682>;

/**
 * Informe de rendimentos do BNDES ("Comprovante de Rendimentos Pagos e de Imposto sobre a Renda Retido na Fonte") no
 * leiaute da IN RFB nº 1.682/2016.
 */
export class EstencilInformeRendimentosBndesIn1682
  extends EstencilInformeRendimentos<"informe-rendimentos-bndes-in1682", ItemDeIsentosIn1682> {
  readonly id = "informe-rendimentos-bndes-in1682";
  readonly badge = { icone: "bndes.svg", alt: "BNDES", texto: "Informe de rendimentos (IN nº 1.682/2016)" };
  protected readonly modelos: readonly Modelo<ItemDeIsentosIn1682>[] = [MODELO_SAP];
  protected readonly tabela = "arquivo_informe_rendimentos_bndes_in1682";

  async formulario() {
    return (await import("./informe-rendimentos-in1682-form")).EstencilInformeRendimentosBndesIn1682Form;
  }

  protected campos(
    { tributaveis: t, isentos: i, exclusivos: e }: Resumo<Fisico<ItemDeIsentosIn1682>>,
  ): readonly (readonly [CampoDoInforme, string | null])[] {
    return [
      ["tributaveis.totalDosRendimentos", t.totalDosRendimentos],
      ["tributaveis.previdenciaOficial", t.previdenciaOficial],
      ["tributaveis.previdenciaComplementar", t.previdenciaComplementar],
      ["tributaveis.pensaoAlimenticia", t.pensaoAlimenticia],
      ["tributaveis.impostoRetido", t.impostoRetido],
      // o 4.1 deste leiaute inclui o 13º, que a IN 2.060/2021 separou
      ["isentos.aposentadoria65AnosComDecimoTerceiro", i.aposentadoria65Anos],
      ["isentos.diariasEAjudasDeCusto", i.diariasEAjudasDeCusto],
      ["isentos.molestiaGrave", i.molestiaGrave],
      ["isentos.lucrosEDividendos", i.lucrosEDividendos],
      ["isentos.microempresa", i.microempresa],
      ["isentos.indenizacoes", i.indenizacoes],
      ["isentos.outros", i.outros],
      ["exclusivos.decimoTerceiro", e.decimoTerceiro],
      ["exclusivos.impostoRetidoSobreODecimoTerceiro", e.impostoRetidoSobreODecimoTerceiro],
      ["exclusivos.outros", e.outros],
    ];
  }
}
