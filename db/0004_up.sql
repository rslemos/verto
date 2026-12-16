-- o SHA-256 do conteúdo, em hexadecimal: o mesmo arquivo não é gravado duas vezes
ALTER TABLE arquivo ADD COLUMN sha256 CHAR(64);

-- non-ANSI: sha256() e encode(..., 'hex') (MySQL: SHA2(dados, 256))
UPDATE arquivo SET sha256 = (SELECT encode(sha256(dados), 'hex') FROM arquivo_conteudo WHERE arquivo_id = arquivo.id);

ALTER TABLE arquivo ALTER COLUMN sha256 SET NOT NULL;
ALTER TABLE arquivo ADD CONSTRAINT arquivo_sha256_unico UNIQUE (sha256);
