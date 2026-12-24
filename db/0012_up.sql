CREATE TABLE arquivo_informe_rendimentos_bndes_in1682 (
  arquivo_id    INTEGER PRIMARY KEY REFERENCES arquivo,
  -- o físico e o resumo, como o estêncil os extraiu
  json_extraido TEXT    NOT NULL
);
