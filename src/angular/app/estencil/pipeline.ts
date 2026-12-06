import type { Estencil } from "./estencil";
import type { DadosExtraidosEstencilZero } from "./zero";
import { EstencilZero } from "./zero";

export type Extraido = DadosExtraidosEstencilZero;

// em ordem de prioridade; o EstencilZero, que reconhece qualquer arquivo, fecha a lista
const ESTENCEIS: readonly Estencil<Extraido>[] = [
  new EstencilZero(),
];

export async function reconhece(file: File): Promise<Extraido> {
  for (const estencil of ESTENCEIS) {
    if (await estencil.reconhece(file)) return estencil.extrai(file);
  }
  throw new Error(`nenhum estencil reconheceu ${file.name}`);
}
