// As mesmas categorias da versão 1 (northfinance/categories.py).
// No banco elas continuam com o emoji na frente ("🛒 Mercado"); na tela mostramos
// só o nome, com um ícone desenhado no lugar do emoji.

// As novas seguem o mesmo formato (emoji + nome) para continuar compatível com a versão 1.
export const EXPENSE_CATEGORIES = [
  "🛒 Mercado", "🍔 Comida fora", "🚌 Transporte", "⛽ Gasolina", "🏠 Casa", "💡 Contas", "💊 Saúde",
  "🎓 Educação", "🎮 Lazer", "📺 Assinaturas", "🛍️ Compras", "🐾 Pets", "📦 Outros",
];
// As 5 que aparecem primeiro no Anotar para quem ainda não tem histórico
export const DEFAULT_FAVORITES = ["🛒 Mercado", "🍔 Comida fora", "🚌 Transporte", "💡 Contas", "🎮 Lazer"];

/** As 5 categorias de gasto que aparecem primeiro: as mais usadas, completando com as mais comuns. */
export function favoriteExpenseCategories(mostUsed: string[]): string[] {
  const list = mostUsed.filter((c) => EXPENSE_CATEGORIES.includes(c));
  for (const c of DEFAULT_FAVORITES) if (list.length < 5 && !list.includes(c)) list.push(c);
  return list.slice(0, 5);
}

export const INCOME_CATEGORIES = ["💼 Salário", "💸 Pix recebido", "🧾 Extra", "🏷️ Vendas", "📦 Outros"];
export const OTHERS = "📦 Outros";

// --- Categorias criadas pela pessoa ---
// Guardadas como "emoji nome" (igual às do app), assim funcionam em todo lugar sem consulta extra.
// Na tela, o emoji vira um desenho (ver category-icon.tsx). A ordem aqui é a da escolha de ícone.
export const CUSTOM_ICONS = [
  "🏋️", "💊", "🎁", "✂️", "📚", "🐶", "🐱", "🚗", "🍺", "☕", "👶", "👕",
  "✈️", "🎵", "📱", "🔧", "⛪", "❤️", "🐷", "🏦", "🚲", "🌸", "💻", "🏆",
] as const;
export const MAX_CUSTOM_CATEGORIES = 20;
export const MAX_CATEGORY_NAME = 20;

export type CustomCategory = { id: number; kind: "expense" | "income"; name: string; icon: string; category: string };

/** "🏋️" + "Academia" vira "🏋️ Academia". */
export function customCategory(icon: string, name: string): string {
  return `${icon} ${name}`;
}

/** Confere o nome de uma categoria nova (ou renomeada). Devolve o nome limpo ou a mensagem de erro. */
export function readCategoryName(raw: string, taken: string[]): { name: string } | { error: string } {
  const name = raw.replace(/\s+/g, " ").trim();
  if (name.length < 2) return { error: "Dê um nome com pelo menos 2 letras." };
  if (name.length > MAX_CATEGORY_NAME) return { error: `Use no máximo ${MAX_CATEGORY_NAME} letras.` };
  if (!/^[\p{L}\p{N}][\p{L}\p{N} .,&'()/-]*$/u.test(name)) return { error: "Use só letras e números no nome." };
  const builtIn = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES].map(categoryName);
  if ([...builtIn, ...taken].some((n) => n.toLocaleLowerCase("pt-BR") === name.toLocaleLowerCase("pt-BR"))) {
    return { error: "Já existe uma categoria com esse nome." };
  }
  return { name };
}

// Cor fixa para cada categoria, pelo nome. "Outros" e desconhecidas ficam cinza.
const COLORS: Record<string, string> = {
  Mercado: "#3b82f6",
  Lazer: "#f97316",
  Contas: "#10b981",
  "Comida fora": "#eab308",
  Gasolina: "#ec4899",
  Transporte: "#06b6d4",
  Casa: "#6366f1",
  Saúde: "#f43f5e",
  Educação: "#a855f7",
  Assinaturas: "#84cc16",
  Compras: "#d946ef",
  Pets: "#b45309",
  Vendas: "#0ea5e9",
  Salário: "#22c55e",
  "Pix recebido": "#14b8a6",
  Extra: "#8b5cf6",
};
const OTHER = "#94a3b8";

/** "🛒 Mercado" vira "Mercado". */
export function categoryName(category: string): string {
  const space = category.indexOf(" ");
  return space > 0 && !/[\p{L}\p{N}]/u.test(category.slice(0, space)) ? category.slice(space + 1) : category;
}

// Cores para as categorias criadas pela pessoa: sempre a mesma para o mesmo nome
const CUSTOM_COLORS = ["#0ea5e9", "#f59e0b", "#8b5cf6", "#ef4444", "#14b8a6", "#ec4899", "#84cc16", "#6366f1", "#f97316", "#06b6d4"];

export function categoryColor(category: string): string {
  const name = categoryName(category);
  if (COLORS[name]) return COLORS[name];
  if (name === "Outros" || !CUSTOM_ICONS.some((i) => category.startsWith(i + " "))) return OTHER;
  let hash = 0;
  for (const ch of name.toLocaleLowerCase("pt-BR")) hash = (hash * 31 + ch.codePointAt(0)!) >>> 0;
  return CUSTOM_COLORS[hash % CUSTOM_COLORS.length];
}
