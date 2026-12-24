-- uma linha da tabela de rubricas do pagamento
CREATE TABLE pagamento_bndes_rubrica (
  pagamento_id INTEGER       NOT NULL REFERENCES pagamento_bndes,
  -- a posição na tabela do PDF, a partir de 1
  linha        INTEGER       NOT NULL,
  codigo       VARCHAR(10)   NOT NULL,
  descricao    TEXT,
  quantidade   DECIMAL(12, 2),
  -- o provento menos o desconto: desconto é negativo
  valor        DECIMAL(12, 2) NOT NULL,
  PRIMARY KEY (pagamento_id, linha)
);
