import type { Estencil } from "./estencil";
import type { DadosExtraidosEstencilZero } from "./zero";
import { EstencilZero } from "./zero";

export type Extraido = DadosExtraidosEstencilZero;

// o EstencilZero aceita qualquer arquivo; no empate de confiança, ganha quem vem primeiro
const ESTENCEIS: readonly Estencil<Extraido>[] = [
  new EstencilZero(),
];

export async function extrai(file: File): Promise<Extraido> {
  let melhor: Extraido | undefined;
  for (const estencil of ESTENCEIS) {
    const extraido = await estencil.tentaExtrair(file);
    if (extraido && (!melhor || extraido.confianca > melhor.confianca)) melhor = extraido;
  }
  if (!melhor) throw new Error(`nenhum estencil reconheceu ${file.name}`);
  return melhor;
}
