import type { CampoPredito } from "./predicao";
import type { Solucao } from "./predicao";
import type { SomasDoAno } from "./somas";

/** Um hapax que o usuário somou à fórmula num ano a predizer. */
export interface Somado {
  readonly ano: number;
  readonly codigo: string;
}

/**
 * O campo com os hapax que o usuário somou: em cada solução, o hapax entra no calculado do ano com o sinal da fórmula.
 * As parcelas seguem só as da fórmula: a conta mostra os hapax à parte. A verba que a fórmula já tem não entra de novo,
 * e o hapax só entra no ano a predizer.
 */
export function somaHapax(campo: CampoPredito, somados: readonly Somado[], somas: readonly SomasDoAno[]): CampoPredito {
  // o ano que deixou de ser predito não leva o hapax: a fórmula ali se confere com o informe
  const aPredizer = somados.filter(s => campo.anos.some(a => a.ano === s.ano && a.papel === "predizer"));
  if (aPredizer.length === 0) return campo;
  return { ...campo, solucoes: campo.solucoes.map(solucao => soma(solucao, aPredizer, somas)) };
}

function soma(solucao: Solucao, somados: readonly Somado[], somas: readonly SomasDoAno[]): Solucao {
  const calculado = new Map(solucao.calculado);
  const anos = new Set<number>();
  for (const { ano, codigo } of somados) {
    const valor = somas.find(s => s.ano === ano)?.verbas.get(codigo);
    const antes = calculado.get(ano);
    if (valor === undefined || antes === undefined || solucao.formula.codigos.includes(codigo)) continue;
    const parcela = solucao.formula.sinal * valor;
    calculado.set(ano, antes + parcela);
    anos.add(ano);
  }
  return anos.size === 0 ? solucao : { ...solucao, calculado, comHapax: [...anos] };
}
