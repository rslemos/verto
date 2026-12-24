import { Component } from "@angular/core";
import type { Isentos } from "../informe-rendimentos";
import { ESTILOS_DO_FORM } from "../informe-rendimentos-form";
import { FormularioDoInformeRendimentos } from "../informe-rendimentos-form";
import { IMPORTS_DO_FORM } from "../informe-rendimentos-form";
import type { Item } from "../informe-rendimentos-form";
import { PROVIDERS_DO_FORM } from "../informe-rendimentos-form";
import { TEMPLATE_DO_FORM } from "../informe-rendimentos-form";
import type { ItemDeIsentosIn2060 } from "./informe-rendimentos-in2060";

// o item 9 aparece com a descrição dada pela fonte pagadora junto do nome
const ISENTOS: readonly Item<Isentos<ItemDeIsentosIn2060>>[] = [
  ["4.1", "Aposentadoria (65 anos ou mais)", "aposentadoria65Anos"],
  ["4.2", "13º da aposentadoria (65 anos ou mais)", "decimoTerceiroDaAposentadoria65Anos"],
  ["4.3", "Diárias e ajudas de custo", "diariasEAjudasDeCusto"],
  ["4.4", "Moléstia grave ou acidente em serviço", "molestiaGrave"],
  ["4.5", "Lucros e dividendos", "lucrosEDividendos"],
  ["4.6", "Titular ou sócio de microempresa", "microempresa"],
  ["4.7", "Indenizações por rescisão", "indenizacoes"],
  ["4.8", "Juros de mora", "jurosDeMora"],
  ["4.9", "Outros", "outros"],
];

@Component({
  selector: "app-estencil-informe-rendimentos-bndes-in2060-form",
  providers: PROVIDERS_DO_FORM,
  imports: IMPORTS_DO_FORM,
  template: TEMPLATE_DO_FORM,
  styleUrl: "../../confirmacao.scss",
  styles: ESTILOS_DO_FORM,
})
export class EstencilInformeRendimentosBndesIn2060Form
  extends FormularioDoInformeRendimentos<"informe-rendimentos-bndes-in2060", ItemDeIsentosIn2060> {
  protected readonly isentos = ISENTOS;
}
