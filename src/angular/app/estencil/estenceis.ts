import { InjectionToken } from "@angular/core";
import { EstencilFeriasBndes } from "./bndes/ferias";
import { EstencilPagamentoBndes } from "./bndes/pagamento";
import type { Estencil } from "./estencil";
import type { EstencilZero } from "./zero";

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

/** O extraído de um estêncil, tirado do que o `tentaExtrair` dele devolve. */
type ExtraidoDe<E extends Estencil> = NonNullable<Awaited<ReturnType<E["tentaExtrair"]>>>;

/** Os extraídos de todos os estênceis da lista e do zero: entrar ou sair da lista já muda este tipo. */
export type Extraido = ExtraidoDe<ReturnType<typeof estenceis>[number] | EstencilZero>;
