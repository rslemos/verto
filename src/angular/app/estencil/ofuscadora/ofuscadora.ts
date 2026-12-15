import type { DadosExtraidos } from "../estencil";

/** A ofuscadora não extrai nada: ela só reescreve o arquivo. */
export interface DadosExtraidosOfuscadora extends DadosExtraidos {
  readonly estencilId: "ofuscadora";
}

/** Informações extras dadas pelo usuário para ofuscar: a whitelist, como foi escrita. */
export interface ComplementoOfuscadora {
  readonly preservadas: string;
}
