-- Apagar minha conta: rode uma vez no SQL Editor do Neon (como dono do banco).

-- Quando a pessoa pediu para apagar a conta. Durante 3 dias ela pode recuperar;
-- depois disso, a tarefa diária apaga tudo de vez.
ALTER TABLE members ADD COLUMN IF NOT EXISTS delete_requested_at TIMESTAMPTZ;
