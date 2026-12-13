import { InjectionToken } from "@angular/core";
import { EstencilFeriasBndes } from "./bndes/ferias";
import { EstencilPagamentoBndes } from "./bndes/pagamento";
import type { Estencil } from "./estencil";

// a fábrica roda no contexto de injeção, e assim cada estêncil pode injetar o que precisa (o banco, por exemplo)
function estenceis() {
  return [
    new EstencilPagamentoBndes(),
    new EstencilFeriasBndes(),
  ] as const satisfies readonly Estencil[];
}

export const ESTENCEIS = new InjectionToken<ReturnType<typeof estenceis>>("ESTENCEIS", {
  providedIn: "root",
  factory: estenceis,
});
