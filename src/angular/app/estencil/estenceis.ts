import { InjectionToken } from "@angular/core";
import { EstencilFeriasBndes } from "./bndes/ferias/ferias";
import { EstencilPagamentoBndes } from "./bndes/pagamento/pagamento";
import type { Estencil } from "./estencil";

// a fábrica roda no contexto de injeção, e assim cada estêncil pode injetar o que precisa (o banco, por exemplo)
export const ESTENCEIS = new InjectionToken<readonly Estencil[]>("ESTENCEIS", {
  providedIn: "root",
  factory: () => [
    new EstencilPagamentoBndes(),
    new EstencilFeriasBndes(),
  ],
});
