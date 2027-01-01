import { Injectable } from "@angular/core";
import { inject } from "@angular/core";
import type { DbRow } from "../../../electron/api";
import { Database } from "../database";

/** O que o banco tem de um ano: a quantidade de pagamentos e se tem informe. */
export interface AnoDoAcervo {
  readonly ano: number;
  readonly pagamentos: number;
  readonly informe: boolean;
}

/** Os totais de um ano, em centavos: um por verba, pelo código, e um por campo do informe (nenhum, sem informe). */
export interface SomasDoAno {
  readonly ano: number;
  readonly verbas: ReadonlyMap<string, bigint>;
  readonly campos: ReadonlyMap<string, bigint>;
}

/** Por ano, quantos pagamentos de cada tipo. */
export type PagamentosPorTipo = ReadonlyMap<number, ReadonlyMap<string, number>>;

/** Um pagamento: o ano, o tipo ("sem-tipo" quando falta) e os códigos das verbas dele. */
export interface PagamentoDoAcervo {
  readonly ano: number;
  readonly tipo: string;
  readonly verbas: ReadonlySet<string>;
}

/** Por ano, quantos lançamentos de cada rubrica, pelo código. */
export type LancamentosPorRubrica = ReadonlyMap<number, ReadonlyMap<string, number>>;

/** Os pagamentos e os informes importados, ano a ano. */
@Injectable({ providedIn: "root" })
export class AcervoDaPrevisao {
  private readonly db = inject(Database);

  /**
   * Os anos, do mais recente ao mais antigo que têm documento importado. Um ano sem documento, entre esses dois, também
   * aparece. O ano de um pagamento é o ano da data do crédito.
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
    const primeiro = Math.min(...anos);
    const ultimo = Math.max(...anos);
    return Array.from({ length: ultimo - primeiro + 1 }, (_, i) => ultimo - i).map(ano => {
      const linha = porAno.get(ano);
      return { ano, pagamentos: Number(linha?.["pagamentos"] ?? 0), informe: Number(linha?.["informes"] ?? 0) > 0 };
    });
  }

  /**
   * As somas de cada ano pedido. O total de uma verba soma as rubricas com o código dela em todos os pagamentos do ano,
   * de qualquer tipo. Desconto é negativo.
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
      // dois informes no mesmo ano: não há como saber qual vale
      if (new Set(doAno.map(l => l["informe"])).size > 1) throw new Error(`Mais de um informe no ano ${ano}`);
      return {
        ano,
        verbas: centavosPor("codigo", verbas.filter(l => Number(l["ano"]) === ano)),
        campos: centavosPor("campo", doAno),
      };
    });
  }

  /** Quantos pagamentos de cada tipo cada ano tem. O pagamento sem tipo conta como "sem-tipo". */
  async pagamentosPorTipo(): Promise<PagamentosPorTipo> {
    const linhas = await this.db.query(`
      SELECT EXTRACT(YEAR FROM data_credito) AS ano, COALESCE(tipo, 'sem-tipo') AS tipo, COUNT(*) AS quantos
      FROM pagamento_bndes
      GROUP BY EXTRACT(YEAR FROM data_credito), COALESCE(tipo, 'sem-tipo')
    `);
    return quantosPorAno("tipo", linhas);
  }

  /** Os pagamentos com alguma verba. */
  async pagamentos(): Promise<readonly PagamentoDoAcervo[]> {
    const linhas = await this.db.query(`
      SELECT p.id, EXTRACT(YEAR FROM p.data_credito) AS ano, COALESCE(p.tipo, 'sem-tipo') AS tipo, r.codigo
      FROM pagamento_bndes p JOIN pagamento_bndes_rubrica r ON r.pagamento_id = p.id
      ORDER BY p.id
    `);
    const pagamentos = new Map<number, { ano: number; tipo: string; verbas: Set<string> }>();
    for (const linha of linhas) {
      const id = Number(linha["id"]);
      const pagamento = pagamentos.get(id)
        ?? { ano: Number(linha["ano"]), tipo: String(linha["tipo"]), verbas: new Set() };
      pagamento.verbas.add(String(linha["codigo"]));
      pagamentos.set(id, pagamento);
    }
    return [...pagamentos.values()];
  }

  /** Quantos lançamentos de cada rubrica cada ano tem. */
  async lancamentosPorRubrica(): Promise<LancamentosPorRubrica> {
    return quantosPorAno("codigo", await this.db.query(`
      SELECT EXTRACT(YEAR FROM p.data_credito) AS ano, r.codigo, COUNT(*) AS quantos
      FROM pagamento_bndes p JOIN pagamento_bndes_rubrica r ON r.pagamento_id = p.id
      GROUP BY EXTRACT(YEAR FROM p.data_credito), r.codigo
    `));
  }

  /** A descrição de cada verba, pelo código: a mais comum entre as rubricas com o código dela. */
  async descricoes(): Promise<ReadonlyMap<string, string>> {
    const linhas = await this.db.query(`
      SELECT codigo, descricao
      FROM pagamento_bndes_rubrica
      WHERE descricao IS NOT NULL
      GROUP BY codigo, descricao
      ORDER BY COUNT(*), descricao
    `);
    // da menos comum à mais comum: no mapa, fica a última de cada código
    return new Map(linhas.map(l => [String(l["codigo"]), String(l["descricao"])]));
  }
}

function quantosPorAno(chave: string, linhas: readonly DbRow[]): Map<number, Map<string, number>> {
  const anos = new Set(linhas.map(l => Number(l["ano"])));
  return new Map([...anos].map(ano => [ano, new Map(linhas
    .filter(l => Number(l["ano"]) === ano)
    .map(l => [String(l[chave]), Number(l["quantos"])]))]));
}

function centavosPor(chave: string, linhas: readonly DbRow[]): Map<string, bigint> {
  return new Map(linhas.map(l => [String(l[chave]), BigInt(String(l["centavos"]))]));
}
