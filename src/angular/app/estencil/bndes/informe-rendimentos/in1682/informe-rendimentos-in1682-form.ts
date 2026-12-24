import { Component } from "@angular/core";
import type { Isentos } from "../informe-rendimentos";
import { ESTILOS_DO_FORM } from "../informe-rendimentos-form";
import { FormularioDoInformeRendimentos } from "../informe-rendimentos-form";
import { IMPORTS_DO_FORM } from "../informe-rendimentos-form";
import type { Item } from "../informe-rendimentos-form";
import { PROVIDERS_DO_FORM } from "../informe-rendimentos-form";
import { TEMPLATE_DO_FORM } from "../informe-rendimentos-form";
import type { ItemDeIsentosIn1682 } from "./informe-rendimentos-in1682";

// o item 7 aparece com a descrição dada pela fonte pagadora junto do nome
const ISENTOS: readonly Item<Isentos<ItemDeIsentosIn1682>>[] = [
  ["4.1", "Aposentadoria (65 anos ou mais)", "aposentadoria65Anos"],
  ["4.2", "Diárias e ajudas de custo", "diariasEAjudasDeCusto"],
  ["4.3", "Moléstia grave ou acidente em serviço", "molestiaGrave"],
  ["4.4", "Lucros e dividendos", "lucrosEDividendos"],
  ["4.5", "Titular ou sócio de microempresa", "microempresa"],
  ["4.6", "Indenizações por rescisão", "indenizacoes"],
  ["4.7", "Outros", "outros"],
];

@Component({
  selector: "app-estencil-informe-rendimentos-bndes-in1682-form",
  providers: PROVIDERS_DO_FORM,
  imports: IMPORTS_DO_FORM,
  template: TEMPLATE_DO_FORM,
  styleUrl: "../../confirmacao.scss",
  styles: ESTILOS_DO_FORM,
})
export class EstencilInformeRendimentosBndesIn1682Form
  extends FormularioDoInformeRendimentos<"informe-rendimentos-bndes-in1682", ItemDeIsentosIn1682> {
  protected readonly isentos = ISENTOS;
}
