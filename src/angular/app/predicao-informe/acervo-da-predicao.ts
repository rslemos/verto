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

/** As somas de um ano, em centavos: cada verba, pelo código, e cada campo do informe, se o ano tem informe. */
export interface SomasDoAno {
  readonly ano: number;
  readonly verbas: ReadonlyMap<string, bigint>;
  readonly campos: ReadonlyMap<string, bigint> | undefined;
}

/** Os documentos importados, como o caso de uso os enxerga: pagamentos e informes, ano a ano. */
@Injectable({ providedIn: "root" })
export class AcervoDaPredicao {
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
}

function centavosPor(chave: string, linhas: readonly DbRow[]): Map<string, bigint> {
  return new Map(linhas.map(l => [String(l[chave]), BigInt(String(l["centavos"]))]));
}
