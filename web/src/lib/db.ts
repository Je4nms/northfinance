// Conversa com o mesmo banco PostgreSQL (Neon) da versão 1.
// As consultas são SQL puro, iguais às do Python. Quem cria as tabelas e colunas
// ainda é a versão 1 (northfinance/db.py), então aqui só lemos e escrevemos.
import postgres from "postgres";

import { customCategory, EXPENSE_CATEGORIES, INCOME_CATEGORIES, OTHERS, type CustomCategory } from "@/lib/categories";

const url = process.env.DATABASE_URL!;
const sql = postgres(url, { ssl: url.includes("neon.tech") ? "require" : false });

export type Kind = "expense" | "income";

export type Transaction = {
  id: number;
  kind: Kind;
  amountCents: number;
  category: string;
  description: string | null;
  occurredOn: Date;
};

function toTransaction(r: postgres.Row): Transaction {
  return {
    id: r.id,
    kind: r.kind,
    amountCents: r.amount_cents,
    category: r.category,
    description: r.description,
    occurredOn: r.occurred_on,
  };
}

// --- Convidados ---

export async function isMember(email: string): Promise<boolean> {
  return (await memberStatus(email)) === "active";
}

/**
 * "none": ainda não entrou com convite. "active": usa o app normalmente.
 * "deleting": pediu para apagar a conta e está nos 3 dias em que pode recuperar.
 */
export async function memberStatus(email: string): Promise<"none" | "active" | "deleting"> {
  const rows = (await deletionReady())
    ? await sql`SELECT delete_requested_at IS NOT NULL AS deleting FROM members WHERE email = ${email}`
    : await sql`SELECT false AS deleting FROM members WHERE email = ${email}`;
  if (!rows.length) return "none";
  return rows[0].deleting ? "deleting" : "active";
}

// --- Apagar minha conta (3 dias para recuperar) ---
// A coluna delete_requested_at é criada por web/sql/apagar-conta.sql.

export const DELETE_GRACE_DAYS = 3;
let deletionColumn = false; // depois de achar a coluna uma vez, não precisa olhar de novo

export async function deletionReady(): Promise<boolean> {
  if (deletionColumn) return true;
  const [{ ok }] = await sql`
    SELECT EXISTS (
      SELECT 1 FROM information_schema.columns WHERE table_name = 'members' AND column_name = 'delete_requested_at'
    ) AS ok
  `;
  deletionColumn = ok;
  return ok;
}

/** Marca a conta para ser apagada. Os dados ficam escondidos e as notificações param. */
export async function requestDeletion(email: string): Promise<void> {
  await sql`UPDATE members SET delete_requested_at = now() WHERE email = ${email} AND delete_requested_at IS NULL`;
}

/** Desiste de apagar: tudo volta como estava. */
export async function cancelDeletion(email: string): Promise<void> {
  await sql`UPDATE members SET delete_requested_at = NULL WHERE email = ${email}`;
}

/** Quantos dias faltam para apagar de vez (1 a 3), ou null se a conta não está para ser apagada. */
export async function deletionDaysLeft(email: string): Promise<number | null> {
  const rows = await sql`
    SELECT CEIL(EXTRACT(EPOCH FROM (delete_requested_at + make_interval(days => ${DELETE_GRACE_DAYS}) - now())) / 86400)::int AS days
    FROM members WHERE email = ${email} AND delete_requested_at IS NOT NULL
  `;
  return rows.length ? Math.max(1, rows[0].days) : null;
}

/**
 * Apaga de vez tudo o que é da pessoa, em todas as tabelas, numa transação só:
 * se der erro no meio, nada é apagado (não fica nada pela metade).
 */
export async function deleteAccountNow(email: string): Promise<void> {
  // Tabela e a coluna com o dono. A ordem importa: o que guarda nas metas sai antes das metas, e o cadastro por último.
  const tables: [string, string][] = [
    ["goal_entries", "owner"], ["goals", "owner"], ["transactions", "owner"], ["recurring_transactions", "owner"],
    ["bills", "owner"], ["push_subscriptions", "owner"], ["notification_settings", "owner"], ["ai_usage", "owner"],
    ["ai_phrases", "owner"], ["custom_categories", "owner"], ["feedback", "email"], ["invite_attempts", "email"], ["members", "email"],
  ];
  // Só as tabelas que existem neste banco (algumas são criadas por SQLs opcionais)
  const existing = new Set(
    (await sql`SELECT tablename FROM pg_tables WHERE schemaname = current_schema() AND tablename IN ${sql(tables.map(([t]) => t))}`)
      .map((r) => r.tablename as string),
  );
  await sql.begin(async (tx) => {
    for (const [table, column] of tables) {
      if (existing.has(table)) await tx`DELETE FROM ${tx(table)} WHERE ${tx(column)} = ${email}`;
    }
  });
}

/** Tarefa diária: apaga de vez as contas que passaram dos 3 dias. Devolve quantas foram apagadas. */
export async function purgeExpiredDeletions(): Promise<number> {
  if (!(await deletionReady())) return 0;
  const rows = await sql`
    SELECT email FROM members
    WHERE delete_requested_at IS NOT NULL AND delete_requested_at < now() - make_interval(days => ${DELETE_GRACE_DAYS})
  `;
  for (const r of rows) await deleteAccountNow(r.email);
  return rows.length;
}

/** "Lembrar a categoria": a categoria usada da última vez com essa mesma descrição (sem diferenciar maiúsculas). */
export async function lastCategoryFor(owner: string, kind: Kind, description: string): Promise<string | null> {
  const rows = await sql`
    SELECT category FROM transactions
    WHERE owner = ${owner} AND kind = ${kind} AND lower(trim(description)) = lower(${description})
    ORDER BY occurred_on DESC, id DESC
    LIMIT 1
  `;
  return rows[0]?.category ?? null;
}

export async function addMember(email: string, name: string | null): Promise<void> {
  await sql`INSERT INTO members (email, name) VALUES (${email}, ${name}) ON CONFLICT (email) DO NOTHING`;
}

/**
 * Limite de tentativas do código de convite: no máximo 5 erros a cada 15 minutos por conta.
 * Assim ninguém consegue ficar "chutando" códigos até acertar.
 */
export async function inviteAttemptsBlocked(email: string): Promise<boolean> {
  // A tabela é criada uma vez só. Depois, o usuário limitado do banco (que não pode criar tabelas) só lê e escreve nela.
  const [{ exists }] = await sql`SELECT to_regclass('invite_attempts') IS NOT NULL AS exists`;
  if (!exists) {
    await sql`
      CREATE TABLE invite_attempts (
        email VARCHAR(254) NOT NULL,
        attempted_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `;
  }
  const rows = await sql`
    SELECT COUNT(*)::int AS n FROM invite_attempts
    WHERE email = ${email} AND attempted_at > now() - interval '15 minutes'
  `;
  return rows[0].n >= 5;
}

export async function recordFailedInvite(email: string): Promise<void> {
  await sql`INSERT INTO invite_attempts (email) VALUES (${email})`;
}

// --- Lançamentos ---

/** Lançamentos entre `start` (incluído) e `end` (não incluído), do mais novo ao mais antigo. */
export async function listTransactions(owner: string, start: Date, end: Date): Promise<Transaction[]> {
  const rows = await sql`
    SELECT id, kind, amount_cents, category, description, occurred_on
    FROM transactions
    WHERE owner = ${owner} AND occurred_on >= ${start} AND occurred_on < ${end}
    ORDER BY occurred_on DESC, id DESC
  `;
  return rows.map(toTransaction);
}

export async function addTransaction(
  owner: string,
  t: { kind: Kind; amountCents: number; category: string; description: string | null; occurredOn: string },
): Promise<void> {
  await sql`
    INSERT INTO transactions (owner, kind, amount_cents, category, description, occurred_on)
    VALUES (${owner}, ${t.kind}, ${t.amountCents}, ${t.category}, ${t.description}, ${t.occurredOn})
  `;
}

// --- Aceite dos Termos e da Política (colunas criadas por web/sql/termos.sql) ---

let termsColumns = false;
export async function termsReady(): Promise<boolean> {
  if (termsColumns) return true;
  const [{ ok }] = await sql`
    SELECT EXISTS (
      SELECT 1 FROM information_schema.columns WHERE table_name = 'members' AND column_name = 'terms_version'
    ) AS ok
  `;
  termsColumns = ok;
  return ok;
}

/** A versão dos Termos que a pessoa aceitou (null se ainda não aceitou nenhuma). */
export async function acceptedTermsVersion(email: string): Promise<string | null> {
  const rows = await sql`SELECT terms_version FROM members WHERE email = ${email}`;
  return rows[0]?.terms_version ?? null;
}

export async function acceptTerms(email: string, version: string): Promise<void> {
  await sql`UPDATE members SET terms_version = ${version}, terms_accepted_at = now() WHERE email = ${email}`;
}

// --- Retrospectiva do ano (cartão de janeiro) ---

export type YearSummary = { entries: number; savedCents: number; topCategory: string | null; bestMonth: number | null };

/** Quantos lançamentos, quanto guardou nas metas, a categoria com mais gasto e o mês com menos gasto do ano. */
export async function yearSummary(owner: string, year: number): Promise<YearSummary> {
  const from = `${year}-01-01`, to = `${year + 1}-01-01`;
  const [[count], top, months, saved] = await Promise.all([
    sql`SELECT count(*)::int AS n FROM transactions WHERE owner = ${owner} AND occurred_on >= ${from} AND occurred_on < ${to}`,
    sql`SELECT category FROM transactions WHERE owner = ${owner} AND kind = 'expense' AND occurred_on >= ${from} AND occurred_on < ${to}
        GROUP BY category ORDER BY sum(amount_cents) DESC LIMIT 1`,
    sql`SELECT extract(month FROM occurred_on)::int AS m, sum(amount_cents)::bigint AS total FROM transactions
        WHERE owner = ${owner} AND kind = 'expense' AND occurred_on >= ${from} AND occurred_on < ${to}
        GROUP BY 1 HAVING count(*) >= 5 ORDER BY 2 ASC LIMIT 1`,
    goalsReady().then(async (ok): Promise<number> => {
      if (!ok) return 0;
      const [r] = await sql`SELECT coalesce(sum(amount_cents), 0)::bigint AS total FROM goal_entries WHERE owner = ${owner} AND occurred_on >= ${from} AND occurred_on < ${to}`;
      return Number(r.total);
    }),
  ]);
  return { entries: count.n, savedCents: saved, topCategory: top[0]?.category ?? null, bestMonth: months[0] ? months[0].m - 1 : null };
}

// --- Importar extrato ---

/** Lançamentos que já existem no período do arquivo, para marcar os repetidos (mesmo dia, valor e tipo). */
export async function importMatches(owner: string, from: string, to: string): Promise<{ date: string; amountCents: number; kind: Kind; description: string }[]> {
  const rows = await sql`
    SELECT to_char(occurred_on, 'YYYY-MM-DD') AS day, amount_cents, kind, coalesce(description, '') AS description
    FROM transactions
    WHERE owner = ${owner} AND occurred_on >= ${from} AND occurred_on <= ${to}
  `;
  return rows.map((r) => ({ date: r.day, amountCents: r.amount_cents, kind: r.kind, description: r.description }));
}

/** "Lembrar a categoria" para várias descrições de uma vez: a última usada com cada uma. */
export async function lastCategoriesFor(owner: string, descriptions: string[]): Promise<Map<string, string>> {
  const keys = [...new Set(descriptions.map((d) => d.trim().toLowerCase()))];
  if (keys.length === 0) return new Map();
  const rows = await sql`
    SELECT DISTINCT ON (kind, lower(trim(description))) kind, lower(trim(description)) AS key, category
    FROM transactions
    WHERE owner = ${owner} AND lower(trim(description)) = ANY(${keys})
    ORDER BY kind, lower(trim(description)), occurred_on DESC, id DESC
  `;
  return new Map(rows.map((r) => [`${r.kind}|${r.key}`, r.category as string]));
}

/** Salva os lançamentos importados de uma vez (ou nenhum, se algo falhar). */
export async function addImportedTransactions(
  owner: string,
  rows: { kind: Kind; amountCents: number; category: string; description: string; occurredOn: string }[],
): Promise<void> {
  await sql.begin(async (tx) => {
    for (const r of rows) {
      await tx`
        INSERT INTO transactions (owner, kind, amount_cents, category, description, occurred_on)
        VALUES (${owner}, ${r.kind}, ${r.amountCents}, ${r.category}, ${r.description}, ${r.occurredOn})
      `;
    }
  });
}

// --- Categorias personalizadas (tabela criada por web/sql/categorias.sql) ---

export async function customCategoriesReady(): Promise<boolean> {
  const [{ ok }] = await sql`SELECT to_regclass('custom_categories') IS NOT NULL AS ok`;
  return ok;
}

export async function listCustomCategories(owner: string): Promise<CustomCategory[]> {
  if (!(await customCategoriesReady())) return [];
  const rows = await sql`SELECT id, kind, name, icon FROM custom_categories WHERE owner = ${owner} ORDER BY lower(name)`;
  return rows.map((r) => ({ id: r.id, kind: r.kind, name: r.name, icon: r.icon, category: customCategory(r.icon, r.name) }));
}

/** As categorias que a pessoa pode usar: as do app (com "Outros" no fim) e as que ela criou. */
export async function allowedCategories(owner: string, kind: Kind): Promise<string[]> {
  const builtIn = kind === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const mine = (await listCustomCategories(owner)).filter((c) => c.kind === kind).map((c) => c.category);
  return [...builtIn.filter((c) => c !== OTHERS), ...mine, OTHERS];
}

export async function addCustomCategory(owner: string, c: { kind: Kind; name: string; icon: string }): Promise<void> {
  await sql`INSERT INTO custom_categories (owner, kind, name, icon) VALUES (${owner}, ${c.kind}, ${c.name}, ${c.icon})`;
}

/**
 * Renomeia ou troca o ícone. Os lançamentos, gastos fixos e contas que usavam a categoria mudam junto
 * (tudo numa transação só).
 */
export async function updateCustomCategory(owner: string, id: number, c: { name: string; icon: string }): Promise<boolean> {
  const [old] = await sql`SELECT kind, name, icon FROM custom_categories WHERE id = ${id} AND owner = ${owner}`;
  if (!old) return false;
  const from = customCategory(old.icon, old.name), to = customCategory(c.icon, c.name);
  await sql.begin(async (tx) => {
    await tx`UPDATE custom_categories SET name = ${c.name}, icon = ${c.icon} WHERE id = ${id} AND owner = ${owner}`;
    await moveCategory(tx, owner, from, to);
  });
  return true;
}

/** Apaga a categoria. O que estava nela vai para "Outros": nenhum lançamento se perde. */
export async function deleteCustomCategory(owner: string, id: number): Promise<void> {
  const [old] = await sql`SELECT name, icon FROM custom_categories WHERE id = ${id} AND owner = ${owner}`;
  if (!old) return;
  await sql.begin(async (tx) => {
    await tx`DELETE FROM custom_categories WHERE id = ${id} AND owner = ${owner}`;
    await moveCategory(tx, owner, customCategory(old.icon, old.name), OTHERS);
  });
}

/** Troca a categoria em todos os lugares onde ela aparece (só as tabelas que existem neste banco). */
async function moveCategory(tx: postgres.TransactionSql, owner: string, from: string, to: string): Promise<void> {
  if (from === to) return;
  await tx`UPDATE transactions SET category = ${to} WHERE owner = ${owner} AND category = ${from}`;
  const [{ recurring, bills }] = await tx`
    SELECT to_regclass('recurring_transactions') IS NOT NULL AS recurring, to_regclass('bills') IS NOT NULL AS bills
  `;
  if (recurring) await tx`UPDATE recurring_transactions SET category = ${to} WHERE owner = ${owner} AND category = ${from}`;
  if (bills) await tx`UPDATE bills SET category = ${to} WHERE owner = ${owner} AND category = ${from}`;
}

// --- Compras parceladas (colunas criadas por web/sql/parcelas.sql) ---

let installmentColumns = false; // depois de achar as colunas uma vez, não precisa olhar de novo

export async function installmentsReady(): Promise<boolean> {
  if (installmentColumns) return true;
  const [{ ok }] = await sql`
    SELECT EXISTS (
      SELECT 1 FROM information_schema.columns WHERE table_name = 'transactions' AND column_name = 'installment_group'
    ) AS ok
  `;
  installmentColumns = ok;
  return ok;
}

/** Salva todas as parcelas de uma compra de uma vez (ou nenhuma, se der erro). */
export async function addInstallments(
  owner: string,
  p: { category: string; amounts: number[]; dates: string[]; labels: string[] },
): Promise<void> {
  const group = crypto.randomUUID();
  const total = p.amounts.length;
  await sql.begin(async (tx) => {
    for (let i = 0; i < total; i++) {
      await tx`
        INSERT INTO transactions (owner, kind, amount_cents, category, description, occurred_on, installment_group, installment_number, installment_total)
        VALUES (${owner}, 'expense', ${p.amounts[i]}, ${p.category}, ${p.labels[i]}, ${p.dates[i]}, ${group}, ${i + 1}, ${total})
      `;
    }
  });
}

export type InstallmentPurchase = {
  group: string; name: string; category: string; total: number;
  totalCents: number; paid: number; remainingCents: number;
};

/** Compras parceladas que ainda têm parcelas para vir (as já terminadas somem da lista). */
export async function listInstallmentPurchases(owner: string, today: Date): Promise<InstallmentPurchase[]> {
  if (!(await installmentsReady())) return [];
  const rows = await sql`
    SELECT installment_group::text AS grp,
           MIN(category) AS category,
           MIN(regexp_replace(description, ' \\(\\d+/\\d+\\)$', '')) AS name,
           MAX(installment_total)::int AS total,
           SUM(amount_cents)::bigint AS total_cents,
           COUNT(*) FILTER (WHERE occurred_on <= ${today})::int AS paid,
           COALESCE(SUM(amount_cents) FILTER (WHERE occurred_on > ${today}), 0)::bigint AS remaining
    FROM transactions
    WHERE owner = ${owner} AND installment_group IS NOT NULL
    GROUP BY installment_group
    HAVING COUNT(*) FILTER (WHERE occurred_on > ${today}) > 0
    ORDER BY MIN(occurred_on) DESC
  `;
  return rows.map((r) => ({
    group: r.grp, name: r.name, category: r.category, total: r.total,
    totalCents: Number(r.total_cents), paid: r.paid, remainingCents: Number(r.remaining),
  }));
}

/** Se o lançamento é parcela de uma compra: qual compra, qual parcela e de quantas. */
export async function installmentOf(owner: string, id: number): Promise<{ group: string; number: number; total: number } | null> {
  if (!(await installmentsReady())) return null;
  const rows = await sql`
    SELECT installment_group::text AS grp, installment_number AS n, installment_total AS t
    FROM transactions WHERE id = ${id} AND owner = ${owner} AND installment_group IS NOT NULL
  `;
  return rows[0] ? { group: rows[0].grp, number: rows[0].n, total: rows[0].t } : null;
}

/** Apaga todas as parcelas de uma compra. */
export async function deleteInstallmentPurchase(owner: string, group: string): Promise<void> {
  await sql`DELETE FROM transactions WHERE owner = ${owner} AND installment_group = ${group}::uuid`;
}

/** Um lançamento apagado, guardado por alguns segundos para o "Desfazer". */
export type DeletedRow = {
  kind: Kind; amountCents: number; category: string; description: string | null; occurredOn: string;
  group: string | null; number: number | null; total: number | null;
};

function toDeleted(r: postgres.Row): DeletedRow {
  return {
    kind: r.kind, amountCents: r.amount_cents, category: r.category, description: r.description,
    occurredOn: isoDay(r.occurred_on), group: r.installment_group ?? null,
    number: r.installment_number ?? null, total: r.installment_total ?? null,
  };
}

function isoDay(d: Date | string): string {
  return typeof d === "string" ? d.slice(0, 10) : d.toISOString().slice(0, 10);
}

/** Apaga e devolve o que foi apagado (para poder desfazer). */
export async function deleteTransactionReturning(owner: string, id: number): Promise<DeletedRow[]> {
  const rows = await sql`DELETE FROM transactions WHERE id = ${id} AND owner = ${owner} RETURNING *`;
  return rows.map(toDeleted);
}

export async function deleteInstallmentPurchaseReturning(owner: string, group: string): Promise<DeletedRow[]> {
  const rows = await sql`DELETE FROM transactions WHERE owner = ${owner} AND installment_group = ${group}::uuid RETURNING *`;
  return rows.map(toDeleted);
}

/** "Desfazer": coloca de volta os lançamentos apagados, todos juntos (ou nenhum, se der erro). */
export async function restoreTransactions(owner: string, rows: DeletedRow[]): Promise<void> {
  const withInstallments = await installmentsReady();
  await sql.begin(async (tx) => {
    for (const r of rows) {
      if (withInstallments && r.group) {
        await tx`
          INSERT INTO transactions (owner, kind, amount_cents, category, description, occurred_on, installment_group, installment_number, installment_total)
          VALUES (${owner}, ${r.kind}, ${r.amountCents}, ${r.category}, ${r.description}, ${r.occurredOn}, ${r.group}::uuid, ${r.number}, ${r.total})
        `;
      } else {
        await tx`
          INSERT INTO transactions (owner, kind, amount_cents, category, description, occurred_on)
          VALUES (${owner}, ${r.kind}, ${r.amountCents}, ${r.category}, ${r.description}, ${r.occurredOn})
        `;
      }
    }
  });
}

/** O "owner" no WHERE garante que ninguém apaga o lançamento de outra pessoa. */
export async function deleteTransaction(owner: string, id: number): Promise<void> {
  await sql`DELETE FROM transactions WHERE id = ${id} AND owner = ${owner}`;
}

export async function monthTotals(owner: string, start: Date, end: Date): Promise<Record<Kind, number>> {
  const rows = await sql`
    SELECT kind, SUM(amount_cents)::int AS total
    FROM transactions
    WHERE owner = ${owner} AND occurred_on >= ${start} AND occurred_on < ${end}
    GROUP BY kind
  `;
  const totals: Record<Kind, number> = { income: 0, expense: 0 };
  for (const r of rows) totals[r.kind as Kind] = r.total;
  return totals;
}

export async function expensesByCategory(owner: string, start: Date, end: Date) {
  const rows = await sql`
    SELECT category, SUM(amount_cents)::int AS total, COUNT(*)::int AS count
    FROM transactions
    WHERE owner = ${owner} AND kind = 'expense' AND occurred_on >= ${start} AND occurred_on < ${end}
    GROUP BY category
    ORDER BY total DESC
  `;
  return rows.map((r) => ({ category: r.category as string, totalCents: r.total as number, count: r.count as number }));
}

// --- Meta do mês ---

export async function getGoal(email: string): Promise<number | null> {
  const rows = await sql`SELECT monthly_goal_cents FROM members WHERE email = ${email}`;
  return rows[0]?.monthly_goal_cents ?? null;
}

export async function setGoal(email: string, goalCents: number | null): Promise<void> {
  await sql`UPDATE members SET monthly_goal_cents = ${goalCents} WHERE email = ${email}`;
}

// --- Sugestões e "Está curtindo?" ---

export async function addFeedback(email: string, message: string): Promise<void> {
  await sql`INSERT INTO feedback (email, message) VALUES (${email}, ${message})`;
}

/** Perguntar "Está curtindo?" só para quem já anotou 5 lançamentos e ainda não respondeu. */
export async function shouldAskEnjoying(email: string): Promise<boolean> {
  const rows = await sql`
    SELECT m.enjoying IS NULL
       AND (SELECT COUNT(*) FROM transactions t WHERE t.owner = m.email) >= 5 AS ask
    FROM members m
    WHERE m.email = ${email}
  `;
  return Boolean(rows[0]?.ask);
}

export async function setEnjoying(email: string, answer: string): Promise<void> {
  await sql`UPDATE members SET enjoying = ${answer} WHERE email = ${email}`;
}

// --- Editar lançamento ---

export async function getTransaction(owner: string, id: number): Promise<Transaction | null> {
  const rows = await sql`
    SELECT id, kind, amount_cents, category, description, occurred_on
    FROM transactions WHERE id = ${id} AND owner = ${owner}
  `;
  return rows[0] ? toTransaction(rows[0]) : null;
}

/** O "owner" no WHERE garante que ninguém edita o lançamento de outra pessoa. */
export async function updateTransaction(
  owner: string,
  id: number,
  t: { kind: Kind; amountCents: number; category: string; description: string | null; occurredOn: string },
): Promise<void> {
  await sql`
    UPDATE transactions
    SET kind = ${t.kind}, amount_cents = ${t.amountCents}, category = ${t.category},
        description = ${t.description}, occurred_on = ${t.occurredOn}
    WHERE id = ${id} AND owner = ${owner}
  `;
}

// --- Gráfico por dia e comparação com o mês passado ---

/** Quanto foi gasto em cada dia do período: { "2026-10-05": 12345, ... } */
export async function expensesByDay(owner: string, start: Date, end: Date): Promise<Map<string, number>> {
  const rows = await sql`
    SELECT occurred_on::text AS day, SUM(amount_cents)::int AS total
    FROM transactions
    WHERE owner = ${owner} AND kind = 'expense' AND occurred_on >= ${start} AND occurred_on < ${end}
    GROUP BY occurred_on
  `;
  return new Map(rows.map((r) => [r.day as string, r.total as number]));
}

export async function expensesBetween(owner: string, start: Date, end: Date): Promise<number> {
  const rows = await sql`
    SELECT COALESCE(SUM(amount_cents), 0)::int AS total
    FROM transactions
    WHERE owner = ${owner} AND kind = 'expense' AND occurred_on >= ${start} AND occurred_on < ${end}
  `;
  return rows[0].total;
}

// --- Gastos fixos (lançados sozinhos todo mês) ---
// A tabela recurring_transactions é criada pelo SQL do README (o usuário limitado não cria tabelas).

export type Recurring = {
  id: number;
  kind: Kind;
  amountCents: number;
  category: string;
  description: string | null;
  dayOfMonth: number;
};

async function recurringReady(): Promise<boolean> {
  const [{ ok }] = await sql`SELECT to_regclass('recurring_transactions') IS NOT NULL AS ok`;
  return ok;
}

export async function listRecurring(owner: string): Promise<Recurring[]> {
  if (!(await recurringReady())) return [];
  const rows = await sql`
    SELECT id, kind, amount_cents, category, description, day_of_month
    FROM recurring_transactions WHERE owner = ${owner} ORDER BY day_of_month, id
  `;
  return rows.map((r) => ({
    id: r.id,
    kind: r.kind,
    amountCents: r.amount_cents,
    category: r.category,
    description: r.description,
    dayOfMonth: r.day_of_month,
  }));
}

/** Guarda um gasto fixo. O lançamento deste mês é feito junto, então ele começa a valer no próximo. */
export async function addRecurring(
  owner: string,
  t: { kind: Kind; amountCents: number; category: string; description: string | null; dayOfMonth: number; startMonth: string },
): Promise<boolean> {
  if (!(await recurringReady())) return false;
  await sql`
    INSERT INTO recurring_transactions (owner, kind, amount_cents, category, description, day_of_month, last_month)
    VALUES (${owner}, ${t.kind}, ${t.amountCents}, ${t.category}, ${t.description}, ${t.dayOfMonth}, ${t.startMonth})
  `;
  return true;
}

export async function deleteRecurring(owner: string, id: number): Promise<void> {
  await sql`DELETE FROM recurring_transactions WHERE id = ${id} AND owner = ${owner}`;
}

/**
 * Lança os gastos fixos que já "venceram" neste mês e ainda não foram lançados.
 * Roda sempre que a pessoa abre o Início. `month` é o primeiro dia do mês atual.
 */
export async function runRecurring(owner: string, today: Date): Promise<void> {
  if (!(await recurringReady())) return;
  const month = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
  const lastDay = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 0)).getUTCDate();
  await sql.begin(async (tx) => {
    const due = await tx`
      SELECT id, kind, amount_cents, category, description, day_of_month
      FROM recurring_transactions
      WHERE owner = ${owner} AND last_month < ${month}
        AND LEAST(day_of_month, ${lastDay}) <= ${today.getUTCDate()}
      FOR UPDATE
    `;
    for (const r of due) {
      const day = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), Math.min(r.day_of_month, lastDay)));
      await tx`
        INSERT INTO transactions (owner, kind, amount_cents, category, description, occurred_on)
        VALUES (${owner}, ${r.kind}, ${r.amount_cents}, ${r.category}, ${r.description}, ${day})
      `;
      await tx`UPDATE recurring_transactions SET last_month = ${month} WHERE id = ${r.id}`;
    }
  });
}

// --- Contas a vencer (avisam antes do vencimento; você confirma quando pagar) ---
// A tabela bills é criada pelo SQL em web/sql/contas-a-vencer.sql.

export type Bill = {
  id: number;
  name: string;
  amountCents: number;
  category: string;
  dueDay: number;
  nextDue: Date;
};

async function billsReady(): Promise<boolean> {
  const [{ ok }] = await sql`SELECT to_regclass('bills') IS NOT NULL AS ok`;
  return ok;
}

function toBill(r: postgres.Row): Bill {
  return {
    id: r.id,
    name: r.name,
    amountCents: r.amount_cents,
    category: r.category,
    dueDay: r.due_day,
    nextDue: new Date(r.next_due + "T00:00:00Z"),
  };
}

// Função (e não constante) para criar um pedaço novo de SQL a cada consulta
const billColumns = () => sql`id, name, amount_cents, category, due_day, next_due::text AS next_due`;

/** Todas as contas, da que vence primeiro para a última. */
export async function listBills(owner: string): Promise<Bill[]> {
  if (!(await billsReady())) return [];
  const rows = await sql`SELECT ${billColumns()} FROM bills WHERE owner = ${owner} ORDER BY next_due, id`;
  return rows.map(toBill);
}

export async function getBill(owner: string, id: number): Promise<Bill | null> {
  if (!(await billsReady())) return null;
  const rows = await sql`SELECT ${billColumns()} FROM bills WHERE id = ${id} AND owner = ${owner}`;
  return rows[0] ? toBill(rows[0]) : null;
}

export async function addBill(
  owner: string,
  b: { name: string; amountCents: number; category: string; dueDay: number; nextDue: string },
): Promise<boolean> {
  if (!(await billsReady())) return false;
  await sql`
    INSERT INTO bills (owner, name, amount_cents, category, due_day, next_due)
    VALUES (${owner}, ${b.name}, ${b.amountCents}, ${b.category}, ${b.dueDay}, ${b.nextDue})
  `;
  return true;
}

export async function deleteBill(owner: string, id: number): Promise<void> {
  if (!(await billsReady())) return;
  await sql`DELETE FROM bills WHERE id = ${id} AND owner = ${owner}`;
}

/**
 * "Paguei": lança o gasto e passa o vencimento para o mês seguinte, as duas coisas juntas.
 * O `expectedDue` evita lançar duas vezes se a pessoa tocar duas vezes em Confirmar.
 */
export async function payBill(
  owner: string,
  id: number,
  p: { amountCents: number; paidOn: string; expectedDue: string; nextDue: string },
): Promise<boolean> {
  return sql.begin(async (tx) => {
    const [bill] = await tx`
      SELECT name, category FROM bills
      WHERE id = ${id} AND owner = ${owner} AND next_due = ${p.expectedDue}
      FOR UPDATE
    `;
    if (!bill) return false;
    await tx`
      INSERT INTO transactions (owner, kind, amount_cents, category, description, occurred_on)
      VALUES (${owner}, 'expense', ${p.amountCents}, ${bill.category}, ${bill.name}, ${p.paidOn})
    `;
    await tx`UPDATE bills SET next_due = ${p.nextDue} WHERE id = ${id}`;
    return true;
  });
}

// --- Dia do salário e "Sobrou dinheiro?" ---

/** Erro do Postgres "coluna não existe": o SQL do dia do salário ainda não foi rodado. */
const missingColumn = (e: unknown) => (e as { code?: string })?.code === "42703";
// As colunas payday_kind e payday_day são criadas por web/sql/dia-do-salario.sql.

const SALARY = "💼 Salário";

/** A regra salva pela pessoa, ou null (não escolheu ainda, ou o SQL ainda não foi rodado). */
export async function getPaydayRule(email: string): Promise<{ kind: string; day: number | null } | null> {
  try {
    const rows = await sql`SELECT payday_kind, payday_day FROM members WHERE email = ${email}`;
    return rows[0]?.payday_kind ? { kind: rows[0].payday_kind, day: rows[0].payday_day } : null;
  } catch (e) {
    if (missingColumn(e)) return null;
    throw e;
  }
}

/** Salva a regra. Devolve false se as colunas ainda não existem no banco. */
export async function setPaydayRule(email: string, kind: string, day: number | null): Promise<boolean> {
  try {
    await sql`UPDATE members SET payday_kind = ${kind}, payday_day = ${day} WHERE email = ${email}`;
    return true;
  } catch (e) {
    if (missingColumn(e)) return false;
    throw e;
  }
}

/** Dia do maior salário de cada mês, desde `since` (para descobrir a regra sozinho). */
export async function salaryDays(owner: string, since: Date): Promise<Date[]> {
  const rows = await sql`
    SELECT DISTINCT ON (date_trunc('month', occurred_on)) occurred_on::text AS day
    FROM transactions
    WHERE owner = ${owner} AND kind = 'income' AND category = ${SALARY} AND occurred_on >= ${since}
    ORDER BY date_trunc('month', occurred_on), amount_cents DESC
  `;
  return rows.map((r) => new Date(r.day + "T00:00:00Z"));
}

/** Se algum salário já foi anotado a partir de `since` (para a linha sumir quando o salário entra). */
export async function salaryRecordedSince(owner: string, since: Date): Promise<boolean> {
  const rows = await sql`
    SELECT 1 FROM transactions
    WHERE owner = ${owner} AND kind = 'income' AND category = ${SALARY} AND occurred_on >= ${since}
    LIMIT 1
  `;
  return rows.length > 0;
}

/** Gasto médio por mês entre `start` e `end`, contando só os meses que tiveram gastos. */
export async function averageMonthlyExpense(owner: string, start: Date, end: Date): Promise<number | null> {
  const rows = await sql`
    SELECT COALESCE(SUM(amount_cents), 0)::bigint AS total,
           COUNT(DISTINCT date_trunc('month', occurred_on))::int AS months
    FROM transactions
    WHERE owner = ${owner} AND kind = 'expense' AND occurred_on >= ${start} AND occurred_on < ${end}
  `;
  const months = rows[0].months as number;
  return months > 0 ? Math.round(Number(rows[0].total) / months) : null;
}

// --- Categorias que a pessoa mais usa (para o Anotar mostrar só as principais) ---

export async function topExpenseCategories(owner: string, since: Date): Promise<string[]> {
  const rows = await sql`
    SELECT category FROM transactions
    WHERE owner = ${owner} AND kind = 'expense' AND occurred_on >= ${since}
    GROUP BY category
    ORDER BY COUNT(*) DESC, MAX(occurred_on) DESC
    LIMIT 5
  `;
  return rows.map((r) => r.category as string);
}

// --- Metas (a pessoa anota quanto guardou; o app não guarda nem movimenta dinheiro) ---
// As tabelas goals e goal_entries são criadas por web/sql/metas.sql.

export type Goal = {
  id: number;
  name: string;
  icon: string;
  targetCents: number;
  place: string | null;
  savedCents: number;
};

export type GoalEntry = { id: number; goalId: number; goalName: string; goalIcon: string; amountCents: number; occurredOn: Date };

export async function goalsReady(): Promise<boolean> {
  const [{ ok }] = await sql`SELECT to_regclass('goal_entries') IS NOT NULL AS ok`;
  return ok;
}

export async function listGoals(owner: string): Promise<Goal[]> {
  if (!(await goalsReady())) return [];
  const rows = await sql`
    SELECT g.id, g.name, g.icon, g.target_cents, g.place,
           COALESCE((SELECT SUM(e.amount_cents) FROM goal_entries e WHERE e.goal_id = g.id), 0)::int AS saved
    FROM goals g WHERE g.owner = ${owner}
    ORDER BY g.created_at, g.id
  `;
  return rows.map((r) => ({ id: r.id, name: r.name, icon: r.icon, targetCents: r.target_cents, place: r.place, savedCents: r.saved }));
}

export async function addGoal(owner: string, g: { name: string; icon: string; targetCents: number; place: string | null }): Promise<boolean> {
  if (!(await goalsReady())) return false;
  await sql`INSERT INTO goals (owner, name, icon, target_cents, place) VALUES (${owner}, ${g.name}, ${g.icon}, ${g.targetCents}, ${g.place})`;
  return true;
}

export async function updateGoal(owner: string, id: number, g: { name: string; icon: string; targetCents: number; place: string | null }): Promise<void> {
  await sql`
    UPDATE goals SET name = ${g.name}, icon = ${g.icon}, target_cents = ${g.targetCents}, place = ${g.place}
    WHERE id = ${id} AND owner = ${owner}
  `;
}

/** Apaga a meta e o histórico dela (ON DELETE CASCADE). */
export async function deleteGoal(owner: string, id: number): Promise<void> {
  await sql`DELETE FROM goals WHERE id = ${id} AND owner = ${owner}`;
}

/** Quanto já foi guardado numa meta (só se ela for da pessoa). */
export async function goalSaved(owner: string, id: number): Promise<{ name: string; targetCents: number; savedCents: number } | null> {
  const rows = await sql`
    SELECT g.name, g.target_cents, COALESCE(SUM(e.amount_cents), 0)::int AS saved
    FROM goals g LEFT JOIN goal_entries e ON e.goal_id = g.id
    WHERE g.id = ${id} AND g.owner = ${owner}
    GROUP BY g.id
  `;
  return rows[0] ? { name: rows[0].name, targetCents: rows[0].target_cents, savedCents: rows[0].saved } : null;
}

export async function addGoalEntry(owner: string, goalId: number, amountCents: number, occurredOn: string): Promise<void> {
  await sql`
    INSERT INTO goal_entries (owner, goal_id, amount_cents, occurred_on)
    SELECT ${owner}, id, ${amountCents}, ${occurredOn} FROM goals WHERE id = ${goalId} AND owner = ${owner}
  `;
}

export async function deleteGoalEntry(owner: string, id: number): Promise<void> {
  await sql`DELETE FROM goal_entries WHERE id = ${id} AND owner = ${owner}`;
}

/** Anotações de guardar/tirar entre `start` (incluído) e `end` (não incluído); `goalId` filtra uma meta. */
export async function listGoalEntries(owner: string, start: Date, end: Date, goalId?: number): Promise<GoalEntry[]> {
  if (!(await goalsReady())) return [];
  const rows = await sql`
    SELECT e.id, e.goal_id, g.name, g.icon, e.amount_cents, e.occurred_on::text AS day
    FROM goal_entries e JOIN goals g ON g.id = e.goal_id
    WHERE e.owner = ${owner} AND e.occurred_on >= ${start} AND e.occurred_on < ${end}
      ${goalId ? sql`AND e.goal_id = ${goalId}` : sql``}
    ORDER BY e.occurred_on DESC, e.id DESC
  `;
  return rows.map((r) => ({
    id: r.id, goalId: r.goal_id, goalName: r.name, goalIcon: r.icon, amountCents: r.amount_cents,
    occurredOn: new Date(r.day + "T00:00:00Z"),
  }));
}

/** Quanto foi guardado (menos o que foi tirado) entre `start` e `end`. Entra no "Sobrou no mês". */
export async function savedBetween(owner: string, start: Date, end: Date): Promise<number> {
  if (!(await goalsReady())) return 0;
  const rows = await sql`
    SELECT COALESCE(SUM(amount_cents), 0)::int AS total FROM goal_entries
    WHERE owner = ${owner} AND occurred_on >= ${start} AND occurred_on < ${end}
  `;
  return rows[0].total;
}

// --- Assistente de IA ---
// A coluna ai_consent_at e a tabela ai_usage são criadas por web/sql/assistente.sql.

export async function aiReady(): Promise<boolean> {
  const [{ ok }] = await sql`SELECT to_regclass('ai_usage') IS NOT NULL AS ok`;
  return ok;
}

export async function hasAiConsent(email: string): Promise<boolean> {
  if (!(await aiReady())) return false;
  const rows = await sql`SELECT ai_consent_at IS NOT NULL AS ok FROM members WHERE email = ${email}`;
  return Boolean(rows[0]?.ok);
}

export async function giveAiConsent(email: string): Promise<void> {
  await sql`UPDATE members SET ai_consent_at = now() WHERE email = ${email} AND ai_consent_at IS NULL`;
}

/** Perguntas feitas hoje (dia de São Paulo). */
export async function aiQuestionsToday(email: string): Promise<number> {
  if (!(await aiReady())) return 0;
  const rows = await sql`
    SELECT COUNT(*)::int AS n FROM ai_usage
    WHERE owner = ${email} AND (asked_at AT TIME ZONE 'America/Sao_Paulo')::date = (now() AT TIME ZONE 'America/Sao_Paulo')::date
  `;
  return rows[0].n;
}

/**
 * Conta e registra a pergunta de uma vez: só registra se ainda couber no limite do dia.
 * A trava (advisory lock) faz perguntas mandadas ao mesmo tempo pela mesma pessoa esperarem a vez,
 * então ninguém passa do limite mandando várias juntas.
 */
export async function claimAiQuestion(email: string, limit: number): Promise<boolean> {
  return sql.begin(async (tx) => {
    await tx`SELECT pg_advisory_xact_lock(hashtext(${"ai:" + email}))`;
    const [{ n }] = await tx`
      SELECT COUNT(*)::int AS n FROM ai_usage
      WHERE owner = ${email} AND (asked_at AT TIME ZONE 'America/Sao_Paulo')::date = (now() AT TIME ZONE 'America/Sao_Paulo')::date
    `;
    if (n >= limit) return false;
    await tx`INSERT INTO ai_usage (owner) VALUES (${email})`;
    return true;
  });
}

// --- Lançar com uma frase (limite separado do assistente) ---

export async function phrasesReady(): Promise<boolean> {
  const [{ ok }] = await sql`SELECT to_regclass('ai_phrases') IS NOT NULL AS ok`;
  return ok;
}

/** Frases lidas hoje (dia de São Paulo). */
export async function phrasesToday(email: string): Promise<number> {
  const rows = await sql`
    SELECT COUNT(*)::int AS n FROM ai_phrases
    WHERE owner = ${email} AND (used_at AT TIME ZONE 'America/Sao_Paulo')::date = (now() AT TIME ZONE 'America/Sao_Paulo')::date
  `;
  return rows[0].n;
}

export async function recordPhrase(email: string): Promise<void> {
  await sql`INSERT INTO ai_phrases (owner) VALUES (${email})`;
}

/** Busca para a IA: lançamentos de um período, por texto da descrição, categoria e tipo. No máximo `limit`. */
export async function searchTransactions(
  owner: string,
  f: { start: Date; end: Date; text?: string; category?: string; kind?: Kind; limit: number },
): Promise<{ rows: Transaction[]; total: number; sumCents: number }> {
  // Função (e não constante): um pedaço novo de SQL para cada uma das duas consultas
  const where = () => sql`
    owner = ${owner} AND occurred_on >= ${f.start} AND occurred_on < ${f.end}
    ${f.text ? sql`AND description ILIKE ${"%" + f.text.replace(/[%_\\]/g, "\\$&") + "%"}` : sql``}
    ${f.category ? sql`AND category = ${f.category}` : sql``}
    ${f.kind ? sql`AND kind = ${f.kind}` : sql``}
  `;
  const [rows, summary] = await Promise.all([
    sql`SELECT id, kind, amount_cents, category, description, occurred_on FROM transactions WHERE ${where()} ORDER BY occurred_on DESC, id DESC LIMIT ${f.limit}`,
    sql`SELECT COUNT(*)::int AS n, COALESCE(SUM(amount_cents), 0)::bigint AS s FROM transactions WHERE ${where()}`,
  ]);
  return { rows: rows.map(toTransaction), total: summary[0].n, sumCents: Number(summary[0].s) };
}

// --- Notificações ---
// As tabelas push_subscriptions e notification_settings são criadas por web/sql/notificacoes.sql.
// Todos os avisos ficam ligados e sem valores; de notification_settings só usamos o dia do último aviso.

export async function notificationsReady(): Promise<boolean> {
  const [{ ok }] = await sql`SELECT to_regclass('notification_settings') IS NOT NULL AS ok`;
  return ok;
}

export type PushSubscriptionRow = { id: number; owner: string; endpoint: string; p256dh: string; auth: string };

/** Guarda o aparelho. Se o mesmo aparelho já existia (de outra conta), passa a ser desta. */
export async function savePushSubscription(owner: string, s: { endpoint: string; p256dh: string; auth: string }): Promise<void> {
  await sql`
    INSERT INTO push_subscriptions (owner, endpoint, p256dh, auth) VALUES (${owner}, ${s.endpoint}, ${s.p256dh}, ${s.auth})
    ON CONFLICT (endpoint) DO UPDATE SET owner = EXCLUDED.owner, p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth
  `;
}

export async function deletePushSubscription(owner: string, endpoint: string): Promise<void> {
  await sql`DELETE FROM push_subscriptions WHERE owner = ${owner} AND endpoint = ${endpoint}`;
}

/** Aparelho que o serviço de push disse que não existe mais (desinstalou, trocou de celular...). */
export async function deleteExpiredSubscription(id: number): Promise<void> {
  await sql`DELETE FROM push_subscriptions WHERE id = ${id}`;
}

export async function pushSubscriptions(owner?: string): Promise<PushSubscriptionRow[]> {
  const rows = owner
    ? await sql`SELECT id, owner, endpoint, p256dh, auth FROM push_subscriptions WHERE owner = ${owner}`
    : await sql`SELECT id, owner, endpoint, p256dh, auth FROM push_subscriptions ORDER BY owner`;
  return rows.map((r) => ({ id: r.id, owner: r.owner, endpoint: r.endpoint, p256dh: r.p256dh, auth: r.auth }));
}

export async function lastNotificationDay(owner: string): Promise<string | null> {
  const rows = await sql`SELECT last_sent_on::text AS d FROM notification_settings WHERE owner = ${owner}`;
  return rows[0]?.d ?? null;
}

export async function markNotificationSent(owner: string, day: string): Promise<void> {
  await sql`
    INSERT INTO notification_settings (owner, last_sent_on) VALUES (${owner}, ${day})
    ON CONFLICT (owner) DO UPDATE SET last_sent_on = EXCLUDED.last_sent_on
  `;
}

/** Dia (em São Paulo) do último lançamento anotado, para o aviso "faz dias que você não anota". */
export async function lastEntryDay(owner: string): Promise<string | null> {
  const rows = await sql`
    SELECT (MAX(created_at) AT TIME ZONE 'America/Sao_Paulo')::date::text AS d FROM transactions WHERE owner = ${owner}
  `;
  return rows[0]?.d ?? null;
}

/** "Comece em 3 passos": já anotou algum gasto? já criou alguma meta? (o limite vem de getGoal) */
export async function firstSteps(owner: string): Promise<{ expense: boolean; meta: boolean }> {
  const withGoals = await goalsReady();
  const [r] = withGoals
    ? await sql`
        SELECT EXISTS (SELECT 1 FROM transactions WHERE owner = ${owner} AND kind = 'expense') AS expense,
               EXISTS (SELECT 1 FROM goals WHERE owner = ${owner}) AS meta
      `
    : await sql`SELECT EXISTS (SELECT 1 FROM transactions WHERE owner = ${owner} AND kind = 'expense') AS expense, false AS meta`;
  return { expense: r.expense, meta: r.meta };
}

// --- Limite de velocidade (rate limit) ---
// Conta quantas gravações a pessoa fez nos últimos 10 minutos, olhando o horário que cada registro já
// guarda (created_at). Uma gravação em lote (importar extrato, compra parcelada) sai inteira num mesmo
// instante, então conta como UMA só. Não precisa de tabela nova.
export const WRITE_LIMIT = 60;

export async function recentWrites(owner: string): Promise<number> {
  const since = sql`now() - interval '10 minutes'`;
  const parts = [sql`SELECT created_at FROM transactions WHERE owner = ${owner} AND created_at > ${since}`];
  if (await goalsReady()) {
    parts.push(sql`SELECT created_at FROM goal_entries WHERE owner = ${owner} AND created_at > ${since}`);
    parts.push(sql`SELECT created_at FROM goals WHERE owner = ${owner} AND created_at > ${since}`);
  }
  parts.push(sql`SELECT created_at FROM bills WHERE owner = ${owner} AND created_at > ${since}`);
  if (await customCategoriesReady()) parts.push(sql`SELECT created_at FROM custom_categories WHERE owner = ${owner} AND created_at > ${since}`);
  const union = parts.reduce((acc, p) => sql`${acc} UNION ALL ${p}`);
  const [{ n }] = await sql`SELECT COUNT(DISTINCT created_at)::int AS n FROM (${union}) AS w`;
  return n;
}

/** Sugestões enviadas nas últimas 24 horas. */
export async function feedbackToday(owner: string): Promise<number> {
  const [{ n }] = await sql`SELECT COUNT(*)::int AS n FROM feedback WHERE email = ${owner} AND created_at > now() - interval '24 hours'`;
  return n;
}
