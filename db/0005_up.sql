-- estêncil é abstração do código; no banco se gravam arquivos, e estas tabelas são especializações de arquivo
-- non-ANSI: ALTER TABLE ... RENAME TO (igual no SQLite, no DuckDB e no MySQL)
ALTER TABLE estencil_pagamento_bndes RENAME TO arquivo_pagamento_bndes;
ALTER TABLE estencil_ferias_bndes RENAME TO arquivo_ferias_bndes;
