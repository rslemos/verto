/** Um campo a mostrar na confirmação: o nome amigável e a chave dele no resumo. */
export type Campo<T> = readonly [nome: string, chave: keyof T];
