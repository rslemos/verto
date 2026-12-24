-- o líquido: valores interpretados, sem apontar para o arquivo nem para o extraído
CREATE TABLE pagamento_bndes (
  -- non-ANSI: SERIAL (MySQL: AUTO_INCREMENT, SQLite: INTEGER PRIMARY KEY)
  id           SERIAL      PRIMARY KEY,
  -- a classificação do pagamento; nulo quando o estêncil não sabe
  tipo         VARCHAR(20) CONSTRAINT pagamento_bndes_tipo
                           CHECK (tipo IN ('mensal', 'adiantamento', 'decimo-terceiro', 'plr', 'outros')),
  data_credito DATE        NOT NULL,
  -- como o contracheque a escreve
  competencia  DATE
);
