-- Compras parceladas: rode uma vez no SQL Editor do Neon (como dono do banco).

-- Cada parcela é um lançamento no seu mês. Estas colunas ligam as parcelas da mesma compra,
-- para mostrar "3 de 10 pagas" e poder apagar a compra inteira.
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS installment_group UUID;
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS installment_number SMALLINT;
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS installment_total SMALLINT;
CREATE INDEX IF NOT EXISTS transactions_installments ON transactions (owner, installment_group) WHERE installment_group IS NOT NULL;
