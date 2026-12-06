-- Categorias personalizadas: rode uma vez no SQL Editor do Neon (como dono do banco).

-- Cada pessoa pode criar até 20 categorias suas (de gasto ou de ganho).
-- Nos lançamentos, a categoria fica guardada como "ícone nome" (ex.: "🏋️ Academia"), igual às do app.
CREATE TABLE IF NOT EXISTS custom_categories (
  id SERIAL PRIMARY KEY,
  owner VARCHAR(254) NOT NULL,
  kind VARCHAR(10) NOT NULL CHECK (kind IN ('expense', 'income')),
  name VARCHAR(20) NOT NULL,
  icon VARCHAR(16) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS custom_categories_owner_name ON custom_categories (owner, lower(name));
