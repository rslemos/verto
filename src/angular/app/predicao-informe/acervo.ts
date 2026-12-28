import { Injectable } from "@angular/core";
import { inject } from "@angular/core";
import type { DbRow } from "../../../electron/api";
import { Database } from "../database";
import type { SomasDoAno } from "./somas";

/** O que o banco tem de um ano: a quantidade de pagamentos e se tem informe. */
export interface AnoDoAcervo {
  readonly ano: number;
  readonly pagamentos: number;
  readonly informe: boolean;
}

/** As rubricas de um ano: quantos lançamentos e os códigos distintos. */
export interface RubricasDoAno {
  readonly lancamentos: number;
  readonly codigos: ReadonlySet<string>;
}

/** Quantos pagamentos de cada tipo cada ano pedido tem. Sem tipo: `undefined`. */
export type PagamentosPorTipo = ReadonlyMap<number, ReadonlyMap<string | undefined, number>>;

/** Um pagamento do acervo, como a conta o mostra: a data de crédito, no formato do banco (2025-01-30), e o tipo. */
export interface Comprovante {
  readonly ano: number;
  readonly data: string;
  readonly tipo: string | undefined;
}

/** Os pagamentos dos anos pedidos, pelo id, e os pagamentos em que cada código de rubrica aparece. */
export interface Comprovantes {
  readonly pagamentos: ReadonlyMap<number, Comprovante>;
  readonly porCodigo: ReadonlyMap<string, ReadonlySet<number>>;
}

/** Os documentos importados, como o caso de uso os enxerga: pagamentos e informes, ano a ano. */
@Injectable({ providedIn: "root" })
export class Acervo {
  private readonly db = inject(Database);

  /**
   * Os anos do mais recente ao mais antigo com documento importado, sem buracos: o ano do meio sem nenhum documento
   * também aparece. O ano de um pagamento é o ano da data do crédito.
   */
  async anos(): Promise<AnoDoAcervo[]> {
    const linhas = await this.db.query(`
      SELECT ano, SUM(pagamentos) AS pagamentos, SUM(informes) AS informes
      FROM (
        SELECT EXTRACT(YEAR FROM data_credito) AS ano, 1 AS pagamentos, 0 AS informes FROM pagamento_bndes
        UNION ALL
        SELECT ano_calendario, 0, 1 FROM informe_rendimentos_irpf
      ) AS documento
      GROUP BY ano
    `);
    const porAno = new Map(linhas.map(l => [Number(l["ano"]), l]));
    const anos = [...porAno.keys()];
    if (anos.length === 0) return [];
    const [primeiro, ultimo] = [Math.min(...anos), Math.max(...anos)];
    return Array.from({ length: ultimo - primeiro + 1 }, (_, i) => ultimo - i).map(ano => {
      const linha = porAno.get(ano);
      return { ano, pagamentos: Number(linha?.["pagamentos"] ?? 0), informe: Number(linha?.["informes"] ?? 0) > 0 };
    });
  }

  /**
   * As somas de cada ano pedido. A verba de um ano é a soma das rubricas do código nos pagamentos do ano, de qualquer
   * tipo; o desconto entra negativo.
   */
  async somas(anos: readonly number[]): Promise<SomasDoAno[]> {
    const verbas = await this.db.query(`
      SELECT EXTRACT(YEAR FROM p.data_credito) AS ano, r.codigo, CAST(SUM(r.valor) * 100 AS BIGINT) AS centavos
      FROM pagamento_bndes p JOIN pagamento_bndes_rubrica r ON r.pagamento_id = p.id
      GROUP BY EXTRACT(YEAR FROM p.data_credito), r.codigo
    `);
    const campos = await this.db.query(`
      SELECT i.ano_calendario AS ano, i.id AS informe, c.campo, CAST(c.valor * 100 AS BIGINT) AS centavos
      FROM informe_rendimentos_irpf i JOIN informe_rendimentos_irpf_campo c ON c.informe_id = i.id
    `);
    return anos.map(ano => {
      const doAno = campos.filter(l => Number(l["ano"]) === ano);
      // o informe retificador (#48) fica para depois: com dois informes no mesmo ano, não há qual escolher
      if (new Set(doAno.map(l => l["informe"])).size > 1) throw new Error(`Mais de um informe no ano ${ano}`);
      return {
        ano,
        verbas: centavosPor("codigo", verbas.filter(l => Number(l["ano"]) === ano)),
        campos: doAno.length === 0 ? undefined : centavosPor("campo", doAno),
      };
    });
  }

  /** Quantos pagamentos de cada tipo entraram em cada ano pedido: o usuário vê se falta algum comprovante. */
  async pagamentos(anos: readonly number[]): Promise<PagamentosPorTipo> {
    const linhas = await this.db.query(`
      SELECT EXTRACT(YEAR FROM data_credito) AS ano, tipo, COUNT(*) AS quantos
      FROM pagamento_bndes
      GROUP BY EXTRACT(YEAR FROM data_credito), tipo
    `);
    return new Map(anos.map(ano => [ano, new Map(linhas
      .filter(l => Number(l["ano"]) === ano)
      .map(l => [l["tipo"] === null ? undefined : String(l["tipo"]), Number(l["quantos"])] as const))]));
  }

  /** Os pagamentos dos anos pedidos e os códigos de rubrica de cada um. */
  async comprovantes(anos: readonly number[]): Promise<Comprovantes> {
    const linhas = await this.db.query(`
      SELECT DISTINCT p.id, p.data_credito, p.tipo, r.codigo
      FROM pagamento_bndes p JOIN pagamento_bndes_rubrica r ON r.pagamento_id = p.id
    `);
    const pagamentos = new Map<number, Comprovante>();
    const porCodigo = new Map<string, Set<number>>();
    for (const l of linhas) {
      const data = String(l["data_credito"]);
      const ano = Number(data.slice(0, 4));
      if (!anos.includes(ano)) continue;
      const id = Number(l["id"]);
      const codigo = String(l["codigo"]);
      pagamentos.set(id, { ano, data, tipo: l["tipo"] === null ? undefined : String(l["tipo"]) });
      porCodigo.set(codigo, (porCodigo.get(codigo) ?? new Set()).add(id));
    }
    return { pagamentos, porCodigo };
  }

  /** As rubricas de cada ano do acervo. */
  async rubricas(): Promise<ReadonlyMap<number, RubricasDoAno>> {
    const linhas = await this.db.query(`
      SELECT EXTRACT(YEAR FROM p.data_credito) AS ano, r.codigo, COUNT(*) AS lancamentos
      FROM pagamento_bndes p JOIN pagamento_bndes_rubrica r ON r.pagamento_id = p.id
      GROUP BY EXTRACT(YEAR FROM p.data_credito), r.codigo
    `);
    const rubricas = new Map<number, { lancamentos: number; codigos: Set<string> }>();
    for (const l of linhas) {
      const ano = Number(l["ano"]);
      const doAno = rubricas.get(ano) ?? { lancamentos: 0, codigos: new Set<string>() };
      doAno.lancamentos += Number(l["lancamentos"]);
      doAno.codigos.add(String(l["codigo"]));
      rubricas.set(ano, doAno);
    }
    return rubricas;
  }

  /**
   * A descrição de cada código de rubrica: a mais comum no acervo. Com mais de uma descrição para o mesmo código, a
   * mais comum vem seguida de "(e outras)".
   */
  async descricoes(): Promise<ReadonlyMap<string, string>> {
    const linhas = await this.db.query(`
      SELECT codigo, descricao, COUNT(*) AS vezes
      FROM pagamento_bndes_rubrica
      WHERE descricao IS NOT NULL
      GROUP BY codigo, descricao
    `);
    const porCodigo = new Map<string, { descricao: string; vezes: number }[]>();
    for (const l of linhas) {
      const codigo = String(l["codigo"]);
      porCodigo.set(codigo, [...porCodigo.get(codigo) ?? [], { descricao: String(l["descricao"]), vezes: Number(l["vezes"]) }]);
    }
    return new Map([...porCodigo].flatMap(([codigo, descricoes]) => {
      const [comum] = [...descricoes].sort((a, b) => b.vezes - a.vezes);
      if (comum === undefined) return [];
      return [[codigo, descricoes.length > 1 ? `${comum.descricao} (e outras)` : comum.descricao] as const];
    }));
  }
}

function centavosPor(chave: string, linhas: readonly DbRow[]): Map<string, bigint> {
  return new Map(linhas.map(l => [String(l[chave]), BigInt(String(l["centavos"]))]));
}
