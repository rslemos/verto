import { EstencilFeriasBndes } from "./bndes/ferias";
import { EstencilPagamentoBndes } from "./bndes/pagamento";
import type { Estencil } from "./estencil";
import type { EstencilZero } from "./zero";

export const ESTENCEIS = [
  new EstencilPagamentoBndes(),
  new EstencilFeriasBndes(),
] as const satisfies readonly Estencil[];

/** O extraído de um estêncil, tirado do que o `tentaExtrair` dele devolve. */
type ExtraidoDe<E extends Estencil> = NonNullable<Awaited<ReturnType<E["tentaExtrair"]>>>;

/** Os extraídos de todos os estênceis da lista e do zero: entrar ou sair da lista já muda este tipo. */
export type Extraido = ExtraidoDe<(typeof ESTENCEIS)[number] | EstencilZero>;
