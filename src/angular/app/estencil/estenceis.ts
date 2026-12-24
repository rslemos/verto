import { InjectionToken } from "@angular/core";
import { EstencilFeriasBndes } from "./bndes/ferias/ferias";
import { EstencilInformeRendimentosBndesIn1682 } from "./bndes/informe-rendimentos/in1682/informe-rendimentos-in1682";
import { EstencilInformeRendimentosBndesIn2060 } from "./bndes/informe-rendimentos/in2060/informe-rendimentos-in2060";
import { EstencilPagamentoBndes } from "./bndes/pagamento/pagamento";
import type { Estencil } from "./estencil";

// a fábrica roda no contexto de injeção, e assim cada estêncil pode injetar o que precisa (o banco, por exemplo)
export const ESTENCEIS = new InjectionToken<readonly Estencil[]>("ESTENCEIS", {
  providedIn: "root",
  factory: () => [
    new EstencilPagamentoBndes(),
    new EstencilFeriasBndes(),
    new EstencilInformeRendimentosBndesIn2060(),
    new EstencilInformeRendimentosBndesIn1682(),
  ],
});
