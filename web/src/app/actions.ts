"use server";
// Ações que mudam dados. Rodam no servidor: o navegador só manda o formulário.
import { createHmac, timingSafeEqual } from "node:crypto";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { signIn, signOut } from "@/auth";
import { categoryName, CUSTOM_ICONS, customCategory, MAX_CUSTOM_CATEGORIES, OTHERS, readCategoryName } from "@/lib/categories";
import * as db from "@/lib/db";
import { isGoalIcon } from "@/lib/goals";
import { TERMS_VERSION } from "@/lib/legal";
import { installmentAmounts, installmentDates, installmentLabel, MAX_INSTALLMENTS, MIN_INSTALLMENTS } from "@/lib/installments";
import { centsToInput, dayMonth, dueDateIn, firstDueDate, isoDate, parseBRL, shiftMonth, todayInSaoPaulo, toBRL } from "@/lib/money";
import { MAX_PHRASE, PHRASE_DAILY_LIMIT, readPhrase } from "@/lib/quick-entry";
import { guessCategory, isOwnTransfer, MAX_DESCRIPTION, MAX_IMPORT_ROWS, sameMoneyKey, type ImportRow } from "@/lib/statement-import";
import { currentMember, currentUser } from "@/lib/session";
import { safeError } from "@/lib/log";
import { isPushService } from "@/lib/push-hosts";

// Para onde ir depois de entrar (ex.: o simulador manda para as Metas). Só destinos conhecidos.
const AFTER_LOGIN: Record<string, string> = { metas: "/metas" };

export async function enter(form?: FormData) {
  const after = AFTER_LOGIN[String(form?.get("depois") ?? "")];
  await signIn("google", { redirectTo: after ?? "/" });
}

export async function leave() {
  await signOut({ redirectTo: "/entrar" });
}

export type FormState = { error?: string; ok?: string; detail?: string; reached?: string };

// --- Limite de velocidade: protege contra alguém disparar milhares de gravações por um programa ---
const TOO_FAST = "Muitas ações em pouco tempo. Espere alguns minutos e tente de novo.";
async function tooFast(email: string): Promise<boolean> {
  return (await db.recentWrites(email)) >= db.WRITE_LIMIT;
}

// Maior valor aceito num lançamento ou na meta: R$ 1.000.000,00
const MAX_CENTS = 100_000_000;

export async function acceptInvite(_: FormState, form: FormData): Promise<FormState> {
  const user = await currentUser();
  if (!user) redirect("/entrar");
  if (await db.inviteAttemptsBlocked(user.email)) {
    return { error: "Muitas tentativas. Espere 15 minutos e tente de novo." };
  }
  if (form.get("termos") !== "on") return { error: "Para continuar, aceite os Termos de uso e a Política de privacidade." };
  const code = String(form.get("code") ?? "").trim().toUpperCase().slice(0, 64);
  const expected = (process.env.INVITE_CODE ?? "").trim().toUpperCase();
  const same = code.length === expected.length && timingSafeEqual(Buffer.from(code), Buffer.from(expected));
  if (!expected || !same) {
    await db.recordFailedInvite(user.email);
    return { error: "Código errado. Peça o código para quem te convidou." };
  }
  await db.addMember(user.email, user.name);
  if (await db.termsReady()) await db.acceptTerms(user.email, TERMS_VERSION);
  redirect("/");
}

/** "Aceitar e continuar" na janela de Termos atualizados. */
export async function acceptCurrentTerms() {
  const member = await currentMember();
  if (await db.termsReady()) await db.acceptTerms(member.email, TERMS_VERSION);
  refresh();
}

/** Lê e confere os campos do formulário de lançamento (o mesmo do Anotar e do Editar). */
async function readTransaction(owner: string, form: FormData, allowFuture = false) {
  const kind: db.Kind = form.get("kind") === "income" ? "income" : "expense";
  const amountCents = parseBRL(String(form.get("amount") ?? ""));
  const category = String(form.get("category") ?? "");
  const description = String(form.get("description") ?? "").trim().slice(0, 100) || null;
  const occurredOn = String(form.get("date") ?? "");
  const allowed = await db.allowedCategories(owner, kind); // as do app e as que a pessoa criou

  if (!amountCents || amountCents <= 0) return { error: "Coloque o valor." };
  if (amountCents > MAX_CENTS) return { error: "Valor alto demais. O máximo é R$ 1.000.000,00." };
  if (!allowed.includes(category)) return { error: "Escolha uma categoria." };
  const day = /^\d{4}-\d{2}-\d{2}$/.test(occurredOn) ? new Date(occurredOn + "T00:00:00Z") : null;
  // Parcelas de meses que ainda não chegaram podem ter data no futuro
  if (!day || isNaN(day.getTime()) || (!allowFuture && day > todayInSaoPaulo()) || day.getUTCFullYear() < 2000) {
    return { error: "Escolha uma data válida (não pode ser no futuro)." };
  }
  return { data: { kind, amountCents, category, description, occurredOn }, day };
}

export async function addTransaction(_: FormState, form: FormData): Promise<FormState> {
  const member = await currentMember();
  if (await tooFast(member.email)) return { error: TOO_FAST };
  const read = await readTransaction(member.email, form);
  if (!("data" in read) || !read.data) return { error: read.error };
  if (read.data.kind === "expense" && form.get("parcelado") === "on") return addInstallmentPurchase(member.email, read.data, read.day!, form);
  await db.addTransaction(member.email, read.data);

  // "Repetir todo mês": vira um gasto fixo, lançado sozinho no mesmo dia dos próximos meses
  if (form.get("repeat") === "on") {
    const day = read.day!;
    const startMonth = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), 1)).toISOString().slice(0, 10);
    const saved = await db.addRecurring(member.email, { ...read.data, dayOfMonth: day.getUTCDate(), startMonth });
    if (!saved) return { ok: "Salvo, mas os gastos fixos ainda não foram ativados no banco" };
    return { ok: `${read.data.kind === "income" ? "Ganho" : "Gasto"} salvo e repetindo todo dia ${day.getUTCDate()}` };
  }
  return { ok: `${read.data.kind === "income" ? "Ganho" : "Gasto"} salvo` };
}

/**
 * Compra parcelada: uma parcela em cada mês, a partir deste mês ou do próximo.
 * O valor digitado é o total (o app divide) ou o de cada parcela (com juros, o que vem na fatura).
 */
async function addInstallmentPurchase(
  owner: string, data: { category: string; description: string | null; amountCents: number }, purchase: Date, form: FormData,
): Promise<FormState> {
  if (!(await db.installmentsReady())) return { error: "As compras parceladas ainda não foram ativadas no banco." };
  const times = Number(form.get("vezes"));
  if (!Number.isInteger(times) || times < MIN_INSTALLMENTS || times > MAX_INSTALLMENTS) {
    return { error: `Escolha em quantas vezes (de ${MIN_INSTALLMENTS} a ${MAX_INSTALLMENTS}).` };
  }
  const mode = form.get("modo") === "parcela" ? "parcela" : "total";
  if (mode === "total" && data.amountCents < times) return { error: "O valor total é pequeno demais para tantas parcelas." };
  const amounts = installmentAmounts(data.amountCents, times, mode);
  const total = amounts.reduce((a, b) => a + b, 0);
  if (total > MAX_CENTS) return { error: "Valor alto demais. O máximo é R$ 1.000.000,00 no total." };
  const dates = installmentDates(purchase, times, form.get("primeira") !== "este");
  const base = data.description ?? categoryName(data.category);
  await db.addInstallments(owner, {
    category: data.category,
    amounts,
    dates: dates.map(isoDate),
    labels: amounts.map((_, i) => installmentLabel(base, i + 1, times)),
  });
  refresh();
  const same = amounts.every((a) => a === amounts[amounts.length - 1]);
  return {
    ok: "Compra parcelada salva",
    detail: `${times}x de ${toBRL(amounts[amounts.length - 1])}${same ? "" : " (1ª um pouco maior)"} · 1ª em ${MONTHS_SHORT[dates[0].getUTCMonth()]}`,
  };
}

const MONTHS_SHORT = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** Apaga todas as parcelas de uma compra. */
export async function deleteInstallmentPurchase(group: string, redirectTo?: string) {
  const member = await currentMember();
  if (!/^[0-9a-f-]{36}$/.test(group)) return;
  await stashUndo(member.email, await db.deleteInstallmentPurchaseReturning(member.email, group));
  if (redirectTo === "/extrato") redirect("/extrato");
  refresh();
}

export async function updateTransaction(id: number, _: FormState, form: FormData): Promise<FormState> {
  const member = await currentMember();
  if (!Number.isSafeInteger(id)) return { error: "Lançamento não encontrado." };
  const read = await readTransaction(member.email, form, (await db.installmentOf(member.email, id)) !== null);
  if (!("data" in read) || !read.data) return { error: read.error };
  await db.updateTransaction(member.email, id, read.data);
  redirect("/extrato");
}

export async function deleteRecurring(id: number) {
  const member = await currentMember();
  if (!Number.isSafeInteger(id)) return;
  await db.deleteRecurring(member.email, id);
  refresh();
}

// --- Contas a vencer ---

export async function addBill(_: FormState, form: FormData): Promise<FormState> {
  const member = await currentMember();
  if (await tooFast(member.email)) return { error: TOO_FAST };
  const name = String(form.get("name") ?? "").trim().slice(0, 60);
  const amountCents = parseBRL(String(form.get("amount") ?? ""));
  const dueDay = Number(form.get("dueDay"));
  const category = String(form.get("category") ?? "");

  if (!name) return { error: "Dê um nome para a conta (ex.: Luz)." };
  if (!amountCents || amountCents <= 0) return { error: "Coloque o valor." };
  if (amountCents > MAX_CENTS) return { error: "Valor alto demais. O máximo é R$ 1.000.000,00." };
  if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31) return { error: "Escolha o dia do vencimento (1 a 31)." };
  if (!(await db.allowedCategories(member.email, "expense")).includes(category)) return { error: "Escolha uma categoria." };

  const firstDue = firstDueDate(todayInSaoPaulo(), dueDay);
  const saved = await db.addBill(member.email, { name, amountCents, category, dueDay, nextDue: isoDate(firstDue) });
  if (!saved) return { error: "As contas a vencer ainda não foram ativadas no banco." };
  refresh();
  return { ok: "Conta salva", detail: `Vence dia ${dayMonth(firstDue)}` };
}

export async function deleteBill(id: number) {
  const member = await currentMember();
  if (!Number.isSafeInteger(id)) return;
  await db.deleteBill(member.email, id);
  refresh();
}

export type PayState = { error?: string; done?: { name: string; amountCents: number; nextDue: string } };

/** "Paguei": lança o gasto com o valor confirmado e joga o vencimento para o mês seguinte. */
export async function payBill(id: number, _: PayState, form: FormData): Promise<PayState> {
  const member = await currentMember();
  if (await tooFast(member.email)) return { error: TOO_FAST };
  if (!Number.isSafeInteger(id)) return { error: "Conta não encontrada." };
  const amountCents = parseBRL(String(form.get("amount") ?? ""));
  if (!amountCents || amountCents <= 0) return { error: "Coloque o valor pago." };
  if (amountCents > MAX_CENTS) return { error: "Valor alto demais. O máximo é R$ 1.000.000,00." };

  const bill = await db.getBill(member.email, id);
  if (!bill) return { error: "Conta não encontrada." };
  const nextDue = dueDateIn(shiftMonth(bill.nextDue, 1), bill.dueDay);
  const paid = await db.payBill(member.email, id, {
    amountCents,
    paidOn: isoDate(todayInSaoPaulo()),
    expectedDue: isoDate(bill.nextDue),
    nextDue: isoDate(nextDue),
  });
  if (!paid) return { error: "Essa conta já foi paga." };
  refresh();
  return { done: { name: bill.name, amountCents, nextDue: dayMonth(nextDue) } };
}

/** Salva quando a pessoa recebe o salário: dia fixo, 5º dia útil ou último dia útil. */
export async function savePayday(_: FormState, form: FormData): Promise<FormState> {
  const member = await currentMember();
  const kind = String(form.get("kind") ?? "");
  if (!["fixed", "fifth_business", "last_business"].includes(kind)) return { error: "Escolha quando você recebe." };
  const day = kind === "fixed" ? Number(form.get("day")) : null;
  if (kind === "fixed" && (!Number.isInteger(day) || day! < 1 || day! > 31)) return { error: "Escolha um dia de 1 a 31." };
  if (!(await db.setPaydayRule(member.email, kind, day))) return { error: "O dia do salário ainda não foi ativado no banco." };
  refresh();
  return { ok: "Dia do salário salvo" };
}

// --- Metas (a pessoa anota quanto guardou; o app não guarda nem movimenta dinheiro) ---

function readGoal(form: FormData) {
  const name = String(form.get("name") ?? "").trim().slice(0, 60);
  const icon = String(form.get("icon") ?? "");
  const targetCents = parseBRL(String(form.get("target") ?? ""));
  const place = String(form.get("place") ?? "").trim().slice(0, 60) || null;
  if (!name) return { error: "Dê um nome para a meta (ex.: Viagem)." };
  if (!isGoalIcon(icon)) return { error: "Escolha um ícone." };
  if (!targetCents || targetCents <= 0) return { error: "Quanto você quer juntar?" };
  if (targetCents > MAX_CENTS) return { error: "Valor alto demais. O máximo é R$ 1.000.000,00." };
  return { data: { name, icon, targetCents, place } };
}

export async function addGoal(_: FormState, form: FormData): Promise<FormState> {
  const member = await currentMember();
  if (await tooFast(member.email)) return { error: TOO_FAST };
  const read = readGoal(form);
  if (!read.data) return { error: read.error };
  if (!(await db.addGoal(member.email, read.data))) return { error: "As metas ainda não foram ativadas no banco." };
  refresh();
  return { ok: "Meta criada", detail: `${read.data.name}: juntar ${toBRL(read.data.targetCents)}` };
}

export async function updateGoal(id: number, _: FormState, form: FormData): Promise<FormState> {
  const member = await currentMember();
  if (!Number.isSafeInteger(id)) return { error: "Meta não encontrada." };
  const read = readGoal(form);
  if (!read.data) return { error: read.error };
  await db.updateGoal(member.email, id, read.data);
  refresh();
  return { ok: "Meta atualizada" };
}

export async function deleteGoal(id: number) {
  const member = await currentMember();
  if (!Number.isSafeInteger(id)) return;
  await db.deleteGoal(member.email, id);
  refresh();
}

/** "Anotar que guardei" (direction = "in") ou "Anotar que tirei" (direction = "out"). */
export async function addGoalEntry(_: FormState, form: FormData): Promise<FormState> {
  const member = await currentMember();
  if (await tooFast(member.email)) return { error: TOO_FAST };
  const goalId = Number(form.get("goal"));
  const out = form.get("direction") === "out";
  const amountCents = parseBRL(String(form.get("amount") ?? ""));
  const date = String(form.get("date") ?? "");
  const day = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(date + "T00:00:00Z") : null;

  if (!amountCents || amountCents <= 0) return { error: "Coloque o valor." };
  if (amountCents > MAX_CENTS) return { error: "Valor alto demais. O máximo é R$ 1.000.000,00." };
  if (!day || isNaN(day.getTime()) || day > todayInSaoPaulo() || day.getUTCFullYear() < 2000) {
    return { error: "Escolha uma data válida (não pode ser no futuro)." };
  }
  const goal = Number.isSafeInteger(goalId) ? await db.goalSaved(member.email, goalId) : null;
  if (!goal) return { error: "Escolha uma meta." };
  if (out && amountCents > goal.savedCents) {
    return { error: `Essa meta tem só ${toBRL(goal.savedCents)} anotados.` };
  }

  await db.addGoalEntry(member.email, goalId, out ? -amountCents : amountCents, date);
  refresh();
  const after = goal.savedCents + (out ? -amountCents : amountCents);
  if (!out && goal.savedCents < goal.targetCents && after >= goal.targetCents) {
    return { ok: "Meta concluída!", detail: `Você juntou ${toBRL(after)}`, reached: goal.name };
  }
  return {
    ok: "Anotado",
    detail: out ? `${toBRL(amountCents)} saiu de ${goal.name}` : `${toBRL(amountCents)} em ${goal.name}`,
  };
}

export async function deleteGoalEntry(id: number) {
  const member = await currentMember();
  if (!Number.isSafeInteger(id)) return;
  await db.deleteGoalEntry(member.email, id);
  refresh();
}

/** A pessoa aceitou que os lançamentos sejam enviados à IA para responder (LGPD). */
export async function acceptAiConsent() {
  const member = await currentMember();
  await db.giveAiConsent(member.email);
}

// --- Lançar com uma frase ---

export type PhraseFill = { kind: "expense" | "income"; amount: string; category: string; description: string; date: string; more: boolean };

/** A IA lê a frase e devolve os campos para preencher o Anotar. Não salva nada. */
export async function fillFromPhrase(text: string): Promise<{ fill?: PhraseFill; error?: string }> {
  const member = await currentMember();
  const phrase = String(text ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_PHRASE);
  if (phrase.length < 2) return { error: "Escreva o que você gastou ou ganhou." };
  if (!process.env.ANTHROPIC_API_KEY || !(await db.phrasesReady())) return { error: "Essa função ainda não foi ativada." };
  if (!(await db.hasAiConsent(member.email))) return { error: "Aceite o aviso de privacidade para usar a IA." };
  if ((await db.phrasesToday(member.email)) >= PHRASE_DAILY_LIMIT) {
    return { error: `Você já usou as ${PHRASE_DAILY_LIMIT} frases de hoje. Amanhã tem mais!` };
  }
  await db.recordPhrase(member.email);
  try {
    const result = await readPhrase(phrase, todayInSaoPaulo(), await db.listCustomCategories(member.email));
    if ("error" in result) return { error: result.error };
    const { kind, amountCents, category, description, date, more } = result.ok;
    return { fill: { kind, amount: centsToInput(amountCents), category, description, date, more } };
  } catch (err) {
    console.error("frase:", safeError(err));
    return { error: "A IA não conseguiu ler agora. Tente de novo ou preencha abaixo." };
  }
}

// --- Apagar minha conta (3 dias para recuperar) ---

/** Primeiro passo: marca a conta para apagar e sai. Nos próximos 3 dias, entrando de novo dá para recuperar. */
export async function requestAccountDeletion() {
  const member = await currentMember();
  if (!(await db.deletionReady())) return;
  await db.requestDeletion(member.email);
  await signOut({ redirectTo: "/entrar?conta=apagando" });
}

/** Mudou de ideia: tudo volta como estava. */
export async function recoverAccount() {
  const user = await currentUser();
  if (!user) redirect("/entrar");
  await db.cancelDeletion(user.email);
  redirect("/");
}

/** Não quer esperar os 3 dias: apaga tudo agora e sai. */
export async function deleteAccountImmediately() {
  const user = await currentUser();
  if (!user) redirect("/entrar");
  // Só apaga na hora quem já tinha pedido para apagar (o botão só aparece nessa tela)
  if ((await db.memberStatus(user.email)) !== "deleting") redirect("/");
  await db.deleteAccountNow(user.email);
  await signOut({ redirectTo: "/entrar?conta=apagada" });
}

// --- Categorias personalizadas ---

export type CategoryResult = { category?: string; error?: string };

/** Cria uma categoria da pessoa. Devolve o texto da categoria (ex.: "🏋️ Academia") para já marcar no Anotar. */
export async function createCategory(kind: string, rawName: string, icon: string): Promise<CategoryResult> {
  const member = await currentMember();
  if (await tooFast(member.email)) return { error: TOO_FAST };
  if (!(await db.customCategoriesReady())) return { error: "As categorias personalizadas ainda não foram ativadas." };
  if (kind !== "expense" && kind !== "income") return { error: "Tipo inválido." };
  if (!(CUSTOM_ICONS as readonly string[]).includes(icon)) return { error: "Escolha um ícone." };
  const mine = await db.listCustomCategories(member.email);
  if (mine.length >= MAX_CUSTOM_CATEGORIES) return { error: `Você já tem ${MAX_CUSTOM_CATEGORIES} categorias suas. Apague uma no Menu para criar outra.` };
  const read = readCategoryName(String(rawName ?? ""), mine.map((c) => c.name));
  if ("error" in read) return { error: read.error };
  await db.addCustomCategory(member.email, { kind, name: read.name, icon });
  refresh();
  return { category: customCategory(icon, read.name) };
}

/** Renomeia ou troca o ícone (os lançamentos mudam junto). */
export async function updateCategory(id: number, rawName: string, icon: string): Promise<CategoryResult> {
  const member = await currentMember();
  if (!Number.isSafeInteger(id)) return { error: "Categoria não encontrada." };
  if (!(CUSTOM_ICONS as readonly string[]).includes(icon)) return { error: "Escolha um ícone." };
  const others = (await db.listCustomCategories(member.email)).filter((c) => c.id !== id);
  const read = readCategoryName(String(rawName ?? ""), others.map((c) => c.name));
  if ("error" in read) return { error: read.error };
  if (!(await db.updateCustomCategory(member.email, id, { name: read.name, icon }))) return { error: "Categoria não encontrada." };
  refresh();
  return { category: customCategory(icon, read.name) };
}

/** Apaga a categoria; o que estava nela vai para "Outros". */
export async function deleteCategory(id: number) {
  const member = await currentMember();
  if (!Number.isSafeInteger(id)) return;
  await db.deleteCustomCategory(member.email, id);
  refresh();
}

// --- Lembrar a categoria ---

/** A categoria usada da última vez com essa descrição (ex.: "Uber" → Transporte), ou null. */
export async function rememberCategory(kind: string, description: string): Promise<string | null> {
  const member = await currentMember();
  const text = String(description ?? "").replace(/\s+/g, " ").trim().slice(0, 100);
  if (text.length < 2 || (kind !== "expense" && kind !== "income")) return null;
  const category = await db.lastCategoryFor(member.email, kind, text);
  const allowed = await db.allowedCategories(member.email, kind);
  return category && allowed.includes(category) ? category : null;
}

// --- Notificações ---

/** Guarda o aparelho que aceitou receber avisos (vem do navegador: endpoint e chaves). */
export async function savePushSubscription(sub: { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } }): Promise<boolean> {
  const member = await currentMember();
  const endpoint = typeof sub?.endpoint === "string" ? sub.endpoint : "";
  const p256dh = typeof sub?.keys?.p256dh === "string" ? sub.keys.p256dh : "";
  const auth = typeof sub?.keys?.auth === "string" ? sub.keys.auth : "";
  if (!isPushService(endpoint) || endpoint.length > 1000 || !p256dh || p256dh.length > 200 || !auth || auth.length > 100) return false;
  await db.savePushSubscription(member.email, { endpoint, p256dh, auth });
  return true;
}

export async function removePushSubscription(endpoint: string) {
  const member = await currentMember();
  if (typeof endpoint === "string") await db.deletePushSubscription(member.email, endpoint);
}

export async function deleteTransaction(id: number) {
  const member = await currentMember();
  if (!Number.isSafeInteger(id)) return;
  await stashUndo(member.email, await db.deleteTransactionReturning(member.email, id));
  redirect("/extrato");
}

// --- "Desfazer" depois de apagar ---
// O que foi apagado fica num cookie que só o servidor lê, por 30 segundos. A barra "Desfazer"
// aparece por 5 segundos; tocando nela, os lançamentos voltam como estavam (parcelas inclusive).
const UNDO_COOKIE = "nf-desfazer";
const UNDO_SECONDS = 30;

// O cookie vai assinado com a chave secreta do app (AUTH_SECRET): se alguém mexer nele ou fabricar
// um no navegador, a assinatura não bate e o servidor ignora. A assinatura também amarra o cookie
// a quem apagou e à hora em que apagou, então ele não serve para outra pessoa nem depois dos 30 segundos.
function undoSignature(payload: string): Buffer {
  return createHmac("sha256", process.env.AUTH_SECRET ?? "").update("nf-desfazer:" + payload).digest();
}

async function stashUndo(owner: string, rows: db.DeletedRow[]) {
  if (rows.length === 0 || !process.env.AUTH_SECRET) return;
  const store = await cookies();
  const payload = Buffer.from(JSON.stringify({ at: Date.now(), owner, rows })).toString("base64url");
  store.set(UNDO_COOKIE, `${payload}.${undoSignature(payload).toString("base64url")}`, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: UNDO_SECONDS, path: "/",
  });
}

/**
 * Lê o cookie do "Desfazer": confere a assinatura, se é de quem está logado, o prazo e cada campo
 * (ele vem do navegador, então nunca confiamos às cegas).
 */
export async function readUndo(): Promise<db.DeletedRow[] | null> {
  const raw = (await cookies()).get(UNDO_COOKIE)?.value;
  if (!raw || !process.env.AUTH_SECRET) return null;
  const [payload, signature] = raw.split(".");
  if (!payload || !signature) return null;
  const given = Buffer.from(signature, "base64url");
  const expected = undoSignature(payload);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  const user = await currentUser();
  try {
    const { at, owner, rows } = JSON.parse(Buffer.from(payload, "base64url").toString()) as { at: number; owner: string; rows: db.DeletedRow[] };
    if (!user || owner !== user.email) return null;
    if (typeof at !== "number" || Date.now() - at > UNDO_SECONDS * 1000 || !Array.isArray(rows) || rows.length === 0 || rows.length > MAX_INSTALLMENTS) return null;
    const ok = rows.every((r) =>
      (r.kind === "income" || r.kind === "expense") &&
      Number.isInteger(r.amountCents) && r.amountCents > 0 && r.amountCents <= MAX_CENTS &&
      typeof r.category === "string" && r.category.length > 0 && r.category.length <= 40 &&
      (r.description === null || (typeof r.description === "string" && r.description.length <= 100)) &&
      typeof r.occurredOn === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.occurredOn) &&
      (r.group === null || (typeof r.group === "string" && /^[0-9a-f-]{36}$/.test(r.group))) &&
      (r.number === null || (Number.isInteger(r.number) && r.number >= 1 && r.number <= MAX_INSTALLMENTS)) &&
      (r.total === null || (Number.isInteger(r.total) && r.total >= 1 && r.total <= MAX_INSTALLMENTS)));
    return ok ? rows : null;
  } catch {
    return null;
  }
}

export async function undoDelete() {
  const member = await currentMember();
  const rows = await readUndo();
  (await cookies()).delete(UNDO_COOKIE);
  // Desfazer também grava: entra no limite de velocidade como qualquer outra gravação
  if (rows && !(await tooFast(member.email))) await db.restoreTransactions(member.email, rows);
  refresh();
}

export async function dismissUndo() {
  (await cookies()).delete(UNDO_COOKIE);
}

export async function saveGoal(form: FormData) {
  const member = await currentMember();
  const cents = parseBRL(String(form.get("goal") ?? ""));
  await db.setGoal(member.email, cents > 0 && cents <= MAX_CENTS ? cents : null);
  refresh();
}

export async function sendFeedback(_: FormState, form: FormData): Promise<FormState> {
  const member = await currentMember();
  const message = String(form.get("message") ?? "").trim().slice(0, 1000);
  if (!message) return { error: "Escreva a sua sugestão antes de enviar." };
  if ((await db.feedbackToday(member.email)) >= 5) return { error: "Você já mandou 5 sugestões hoje. Obrigado! Amanhã dá para mandar mais." };
  await db.addFeedback(member.email, message);
  return { ok: "Sugestão enviada. Obrigado!" };
}

export async function answerEnjoying(answer: "sim" | "sugestao" | "agora_nao") {
  const member = await currentMember();
  await db.setEnjoying(member.email, answer);
  if (answer === "agora_nao") refresh();
  else redirect(answer === "sim" ? "/menu?curtiu=1" : "/menu?abrir=sugestao");
}

export async function toggleValues() {
  const jar = await cookies();
  if (jar.get("nf-hide")?.value === "1") jar.delete("nf-hide");
  else jar.set("nf-hide", "1", { maxAge: 60 * 60 * 24 * 365, sameSite: "lax", path: "/" });
  refresh();
}

// --- Importar extrato ---
// O navegador lê o arquivo e manda só as linhas (data, valor, tipo, descrição). O arquivo não chega aqui.

export type ImportSuggestion = { category: string; duplicate: "same" | "maybe" | null; transfer: boolean };

/** Confere as linhas lidas do arquivo: quais são válidas e no formato certo. */
function readImportRows(raw: unknown): ImportRow[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_IMPORT_ROWS) return null;
  const today = todayInSaoPaulo();
  const limit = isoDate(new Date(today.getTime() + 86_400_000));
  const oldest = isoDate(new Date(Date.UTC(today.getUTCFullYear() - 5, today.getUTCMonth(), 1)));
  const rows: ImportRow[] = [];
  for (const r of raw) {
    if (!r || typeof r !== "object") return null;
    const { date, amountCents, kind, description } = r as Record<string, unknown>;
    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date > limit || date < oldest) return null;
    if (!Number.isInteger(amountCents) || (amountCents as number) <= 0 || (amountCents as number) > MAX_CENTS) return null;
    if (kind !== "expense" && kind !== "income") return null;
    if (typeof description !== "string") return null;
    rows.push({ date, amountCents: amountCents as number, kind, description: description.replace(/\s+/g, " ").trim().slice(0, MAX_DESCRIPTION) || "Sem descrição" });
  }
  return rows;
}

/** Sugestões para a tela de conferência: categoria, se parece repetido e se é fatura/transferência. */
export async function prepareImport(raw: unknown): Promise<{ suggestions?: ImportSuggestion[]; error?: string }> {
  const member = await currentMember();
  const rows = readImportRows(raw);
  if (!rows) return { error: "Não consegui ler os lançamentos desse arquivo." };
  const dates = rows.map((r) => r.date).sort();
  const [existing, remembered, allowedExpense, allowedIncome] = await Promise.all([
    db.importMatches(member.email, dates[0], dates[dates.length - 1]),
    db.lastCategoriesFor(member.email, rows.map((r) => r.description)),
    db.allowedCategories(member.email, "expense"),
    db.allowedCategories(member.email, "income"),
  ]);
  const exact = new Set(existing.map((e) => `${sameMoneyKey(e)}|${e.description.trim().toLowerCase()}`));
  const money = new Set(existing.map(sameMoneyKey));
  const suggestions = rows.map((r) => {
    const allowed = r.kind === "expense" ? allowedExpense : allowedIncome;
    const memory = remembered.get(`${r.kind}|${r.description.trim().toLowerCase()}`);
    const guess = guessCategory(r.kind, r.description);
    const category = memory && allowed.includes(memory) ? memory : guess && allowed.includes(guess) ? guess : OTHERS;
    const key = sameMoneyKey(r);
    const duplicate = exact.has(`${key}|${r.description.trim().toLowerCase()}`) ? "same" : money.has(key) ? "maybe" : null;
    return { category, duplicate, transfer: isOwnTransfer(r.description) } satisfies ImportSuggestion;
  });
  return { suggestions };
}

/** Salva as linhas que a pessoa confirmou, cada uma com a categoria escolhida. */
export async function saveImport(raw: unknown, categories: unknown): Promise<{ saved?: number; error?: string }> {
  const member = await currentMember();
  if (await tooFast(member.email)) return { error: TOO_FAST };
  const rows = readImportRows(raw);
  if (!rows || !Array.isArray(categories) || categories.length !== rows.length) return { error: "Não consegui salvar. Tente escolher o arquivo de novo." };
  const [allowedExpense, allowedIncome] = await Promise.all([db.allowedCategories(member.email, "expense"), db.allowedCategories(member.email, "income")]);
  const data = rows.map((r, i) => {
    const allowed = r.kind === "expense" ? allowedExpense : allowedIncome;
    const category = typeof categories[i] === "string" && allowed.includes(categories[i]) ? (categories[i] as string) : OTHERS;
    return { kind: r.kind, amountCents: r.amountCents, category, description: r.description, occurredOn: r.date };
  });
  await db.addImportedTransactions(member.email, data);
  refresh();
  return { saved: data.length };
}
