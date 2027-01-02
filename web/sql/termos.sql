-- Termos de uso e Política de privacidade: rode uma vez no SQL Editor do Neon (como dono do banco).

-- Qual versão dos Termos e da Política a pessoa aceitou, e quando.
-- Quando os textos mudarem (nova versão em web/src/lib/legal.ts), o app pede o aceite de novo.
ALTER TABLE members ADD COLUMN IF NOT EXISTS terms_version VARCHAR(20);
ALTER TABLE members ADD COLUMN IF NOT EXISTS terms_accepted_at TIMESTAMPTZ;
