CREATE TABLE estencil_ferias_bndes (
  arquivo_id    INTEGER PRIMARY KEY REFERENCES arquivo,
  -- o resumo e o físico, como o estêncil os extraiu
  json_extraido TEXT    NOT NULL
);
