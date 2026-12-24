-- férias é mais um tipo de pagamento: o comprovante só é documento separado por causa do SAP
ALTER TABLE pagamento_bndes DROP CONSTRAINT pagamento_bndes_tipo;
ALTER TABLE pagamento_bndes ADD CONSTRAINT pagamento_bndes_tipo
  CHECK (tipo IN ('mensal', 'adiantamento', 'decimo-terceiro', 'plr', 'ferias', 'outros'));
