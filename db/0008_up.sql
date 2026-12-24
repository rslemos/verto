-- os totais do pagamento: um registro por total, não uma coluna
CREATE TABLE pagamento_bndes_total (
  pagamento_id INTEGER        NOT NULL REFERENCES pagamento_bndes,
  -- liquido, base-ir etc.: os nomes estão no código, iguais para todos os estênceis
  nome         VARCHAR(30)    NOT NULL,
  valor        DECIMAL(12, 2) NOT NULL,
  PRIMARY KEY (pagamento_id, nome)
);
