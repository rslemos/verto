CREATE TABLE arquivo (
  id        SERIAL      PRIMARY KEY,
  nome      TEXT        NOT NULL,
  tamanho   INTEGER     NOT NULL,
  mimetype  TEXT        NOT NULL,
  estencil  TEXT        NOT NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE arquivo_conteudo (
  arquivo_id  INTEGER PRIMARY KEY REFERENCES arquivo ON DELETE CASCADE,
  dados       BYTEA   NOT NULL
);

CREATE TABLE estencil_zero (
  id         SERIAL      PRIMARY KEY,
  arquivo_id INTEGER     NOT NULL REFERENCES arquivo,
  observacao TEXT,
  criado_em  TIMESTAMPTZ NOT NULL DEFAULT now()
);
