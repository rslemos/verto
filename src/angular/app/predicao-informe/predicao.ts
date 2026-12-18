import { CAMPOS } from "../informe-rendimentos-irpf/campo";
import type { CampoDoInforme } from "../informe-rendimentos-irpf/campo";
import type { SomasDoAno } from "./acervo-da-predicao";
import type { Verba } from "./busca";
import { aprendeFormula } from "./formula";
import type { Formula } from "./formula";

/** O papel de um ano, escolhido pelo usuário. */
export type Papel = "ignorar" | "predizer" | "explicar";

// todo campo do informe, de todo leiaute: o campo que não aparece nos anos em Explicar fica sem fórmula
const TODOS_OS_CAMPOS = Object.keys(CAMPOS) as CampoDoInforme[];

/** Um campo num ano que não foi ignorado: o valor do informe, se o ano tem, e o valor dado pela fórmula, se há. */
export interface CampoNoAno {
  readonly ano: number;
  readonly papel: Exclude<Papel, "ignorar">;
  readonly informe: bigint | undefined;
  readonly calculado: bigint | undefined;
}

/** Um campo do informe: a fórmula aprendida nos anos em Explicar e o campo em cada ano. */
export interface CampoPredito {
  readonly campo: CampoDoInforme;
  readonly formula: Formula | undefined;
  readonly anos: readonly CampoNoAno[];
}

/**
 * Aprende a fórmula de cada campo nos anos em Explicar e aplica a fórmula em todos os anos que não foram ignorados.
 * Nível 1 do aprendizado: a fórmula é a primeira solução da busca; uma verba que só aparece no ano predito fica de
 * fora da conta.
 */
export function prediz(somas: readonly SomasDoAno[], papeis: ReadonlyMap<number, Papel>): CampoPredito[] {
  const papel = (ano: number) => papeis.get(ano) ?? "ignorar";
  const explicar = somas.filter(s => papel(s.ano) === "explicar");
  const codigos = [...new Set(explicar.flatMap(s => [...s.verbas.keys()]))];
  const verbas: Verba[] = codigos.map(codigo => ({ codigo, valores: explicar.map(s => s.verbas.get(codigo) ?? 0n) }));

  return TODOS_OS_CAMPOS.map(campo => {
    const formula = explicar.length === 0 ? undefined : aprende(verbas, explicar, campo);
    return {
      campo,
      formula,
      anos: somas.flatMap(s => {
        const p = papel(s.ano);
        if (p === "ignorar") return [];
        return [{ ano: s.ano, papel: p, informe: s.campos?.get(campo), calculado: formula && aplica(formula, s) }];
      }),
    };
  });
}

function aprende(verbas: readonly Verba[], explicar: readonly SomasDoAno[], campo: CampoDoInforme): Formula | undefined {
  const alvo = explicar.map(s => {
    if (s.campos === undefined) throw new Error(`O ano ${s.ano} está em Explicar sem informe`);
    return s.campos.get(campo);
  });
  // campo não lido em algum ano: não há com o que comparar a soma
  if (!alvo.every((valor): valor is bigint => valor !== undefined)) return undefined;
  // campo zerado em todo ano: qualquer conjunto de verbas que se anula daria zero, e nenhum explica nada
  if (alvo.every(valor => valor === 0n)) return undefined;
  return aprendeFormula(verbas, alvo);
}

function aplica(formula: Formula, somas: SomasDoAno): bigint {
  return formula.sinal * formula.codigos.reduce((total, codigo) => total + (somas.verbas.get(codigo) ?? 0n), 0n);
}
