import type { Comprovantes } from "./acervo";
import { grupo } from "./tipo";
import { porTipo } from "./tipo";

/** Quantos pagamentos do ano, de cada tipo, têm alguma das verbas dadas: o pagamento com duas delas conta uma vez. */
export function quantosPorTipo(
  comprovantes: Comprovantes,
  codigos: readonly string[],
  ano: number,
): ReadonlyMap<string | undefined, number> {
  const ids = new Set(codigos.flatMap(codigo => [...comprovantes.porCodigo.get(codigo) ?? []]));
  const quantos = new Map<string | undefined, number>();
  for (const id of ids) {
    const pagamento = comprovantes.pagamentos.get(id);
    if (pagamento?.ano !== ano) continue;
    quantos.set(pagamento.tipo, (quantos.get(pagamento.tipo) ?? 0) + 1);
  }
  return quantos;
}

/**
 * Os pagamentos do ano em que a verba aparece, por grupo de tipos, com o dia e o mês de cada um: "2× mensal (28/01,
 * 28/02) · 1× 13º (19/12)". O usuário procura esses comprovantes para entender a verba fora do sistema.
 */
export function ondeAparece(comprovantes: Comprovantes, codigo: string, ano: number): string {
  const pagamentos = [...comprovantes.porCodigo.get(codigo) ?? []]
    .flatMap(id => comprovantes.pagamentos.get(id) ?? [])
    .filter(p => p.ano === ano)
    .sort((a, b) => a.data.localeCompare(b.data));
  return porTipo(quantosPorTipo(comprovantes, [codigo], ano)).map(({ tipo, quantos }) => {
    const dias = pagamentos.filter(p => grupo(p.tipo) === tipo).map(p => `${p.data.slice(8, 10)}/${p.data.slice(5, 7)}`);
    return `${quantos}× ${tipo} (${dias.join(", ")})`;
  }).join(" · ");
}
