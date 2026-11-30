-- Lançar com uma frase: rode uma vez no SQL Editor do Neon (como dono do banco).

-- Uma linha por frase lida pela IA: serve para o limite de 30 frases por dia.
-- Fica separado das perguntas do assistente (que continuam com o limite de 20).
CREATE TABLE IF NOT EXISTS ai_phrases (
  id SERIAL PRIMARY KEY,
  owner VARCHAR(254) NOT NULL,
  used_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ai_phrases_owner ON ai_phrases (owner, used_at);
