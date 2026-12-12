import { EstencilFeriasBndes } from "./bndes/ferias";
import { EstencilPagamentoBndes } from "./bndes/pagamento";
import { DocumentoAberto } from "./documento";
import type { Estencil } from "./estencil";
import { EstencilZero } from "./zero";

// no empate de confiança ganha quem vem primeiro: o EstencilZero, que aceita qualquer arquivo com confiança 0,
// fica na frente para que só um estêncil com algum indício passe dele
const ESTENCEIS = [
  new EstencilZero(),
  new EstencilPagamentoBndes(),
  new EstencilFeriasBndes(),
] as const satisfies readonly Estencil[];

/** O extraído de um estêncil, tirado do que o `tentaExtrair` dele devolve. */
type ExtraidoDe<E extends Estencil> = NonNullable<Awaited<ReturnType<E["tentaExtrair"]>>>;

/** Os extraídos de todos os estênceis da lista: entrar ou sair dela já muda este tipo. */
export type Extraido = ExtraidoDe<(typeof ESTENCEIS)[number]>;

export async function extrai(file: File): Promise<Extraido> {
  // o extraído não guarda nada do documento: fecha ao sair, com ou sem erro
  await using documento = new DocumentoAberto(file);
  let melhor: Extraido | undefined;
  for (const estencil of ESTENCEIS) {
    const extraido = await estencil.tentaExtrair(documento);
    if (extraido && (!melhor || extraido.confianca > melhor.confianca)) melhor = extraido;
  }
  if (!melhor) throw new Error(`nenhum estencil reconheceu ${file.name}`);
  return melhor;
}
