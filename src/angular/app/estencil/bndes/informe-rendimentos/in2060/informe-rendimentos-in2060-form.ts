import { JsonPipe } from "@angular/common";
import { Component } from "@angular/core";
import { input } from "@angular/core";
import { model } from "@angular/core";
import type { Formulario } from "../../../estencil";
import { Conteudo } from "../../../../confirmation/conteudo";
import type { Pdf } from "../../../../pdf/pdf";
import type { ComplementoInformeRendimentosBndesIn2060 } from "./informe-rendimentos-in2060";
import type { DadosExtraidosInformeRendimentosBndesIn2060 } from "./informe-rendimentos-in2060";

@Component({
  selector: "app-estencil-informe-rendimentos-bndes-in2060-form",
  imports: [Conteudo, JsonPipe],
  template: `
    <app-conteudo>
      <pre>{{ extraido() | json }}</pre>
    </app-conteudo>
  `,
})
export class EstencilInformeRendimentosBndesIn2060Form
  implements Formulario<DadosExtraidosInformeRendimentosBndesIn2060, ComplementoInformeRendimentosBndesIn2060> {
  readonly extraido = input.required<DadosExtraidosInformeRendimentosBndesIn2060>();
  // o informe não pede nada ao usuário: o complemento fica só pelo contrato
  readonly complemento = model.required<ComplementoInformeRendimentosBndesIn2060>();
  readonly pdf = input<Pdf>();
}
