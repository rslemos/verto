import { Injectable } from "@angular/core";
import { inject } from "@angular/core";
import { Database } from "../database";

/** O que o banco tem de um ano: a quantidade de pagamentos e se tem informe. */
export interface AnoDoAcervo {
  readonly ano: number;
  readonly pagamentos: number;
  readonly informe: boolean;
}

/** Os documentos importados, como o caso de uso os enxerga: pagamentos e informes, ano a ano. */
@Injectable({ providedIn: "root" })
export class AcervoDaPrevisao {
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
    const primeiro = Math.min(...anos);
    const ultimo = Math.max(...anos);
    return Array.from({ length: ultimo - primeiro + 1 }, (_, i) => ultimo - i).map(ano => {
      const linha = porAno.get(ano);
      return { ano, pagamentos: Number(linha?.["pagamentos"] ?? 0), informe: Number(linha?.["informes"] ?? 0) > 0 };
    });
  }
}
