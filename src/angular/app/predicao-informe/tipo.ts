/**
 * Os grupos de tipos de pagamento, na ordem da tela. Os tipos sem grupo próprio caem
 * em "outros"; o pagamento sem tipo vai por último. Os tipos são os que o banco aceita (ver db/): o caso de uso só
 * descreve, sem regra nenhuma por tipo.
 */
const GRUPOS: readonly { readonly nome: string; readonly tipos: readonly string[] }[] = [
  { nome: "mensal", tipos: ["mensal"] },
  { nome: "adiantamento", tipos: ["adiantamento"] },
  { nome: "férias", tipos: ["ferias"] },
  { nome: "13º", tipos: ["decimo-terceiro"] },
  { nome: "PLR", tipos: ["plr"] },
];
const OUTROS = "outros";
const SEM_TIPO = "sem tipo";
const ORDEM = [...GRUPOS.map(g => g.nome), OUTROS, SEM_TIPO];

/** O grupo do tipo de pagamento: o nome que a tela mostra. */
export function grupo(tipo: string | undefined): string {
  if (tipo === undefined) return SEM_TIPO;
  return GRUPOS.find(g => g.tipos.includes(tipo))?.nome ?? OUTROS;
}

/** Quantos pagamentos de cada grupo de tipos, na ordem da tela. */
export function porTipo(quantos: ReadonlyMap<string | undefined, number>): { readonly tipo: string; readonly quantos: number }[] {
  const porGrupo = new Map<string, number>();
  for (const [tipo, n] of quantos) porGrupo.set(grupo(tipo), (porGrupo.get(grupo(tipo)) ?? 0) + n);
  return ORDEM.flatMap(tipo => {
    const n = porGrupo.get(tipo);
    return n === undefined ? [] : [{ tipo, quantos: n }];
  });
}

/** Quantos pagamentos de cada grupo de tipos, na ordem da tela: "12× mensal · 3× férias". */
export function contaTipos(quantos: ReadonlyMap<string | undefined, number>): string {
  return porTipo(quantos).map(({ tipo, quantos }) => `${quantos}× ${tipo}`).join(" · ");
}
