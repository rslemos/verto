-- o líquido do informe: valores interpretados, sem apontar para o arquivo nem para o extraído
CREATE TABLE informe_rendimentos_irpf (
  -- non-ANSI: SERIAL (MySQL: AUTO_INCREMENT, SQLite: INTEGER PRIMARY KEY)
  id             SERIAL      PRIMARY KEY,
  ano_calendario INTEGER     NOT NULL,
  -- o CNPJ da fonte pagadora, como escrito: 00.000.000/0000-00
  cnpj           VARCHAR(18) NOT NULL
);

-- um registro por item dos quadros 3 a 5
CREATE TABLE informe_rendimentos_irpf_campo (
  informe_id INTEGER        NOT NULL REFERENCES informe_rendimentos_irpf,
  -- o campo do informe sem o leiaute da Receita (o número do item muda de um leiaute para outro): tributaveis.impostoRetido,
  -- isentos.outros etc.
  campo      VARCHAR(50)    NOT NULL,
  valor      DECIMAL(12, 2) NOT NULL,
  PRIMARY KEY (informe_id, campo)
);
