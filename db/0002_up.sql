CREATE TABLE estencil_pagamento_bndes (
  arquivo_id    INTEGER     PRIMARY KEY REFERENCES arquivo,
  -- informado por quem importa, se quiser: o contracheque não diz
  tipo          VARCHAR(20) CHECK (tipo IN ('mensal', 'adiantamento', '13-1a-parcela', '13', '13-diferenca', 'plr', 'gratificacao')),
  -- o resumo e o físico, como o estêncil os extraiu
  json_extraido TEXT        NOT NULL
);
