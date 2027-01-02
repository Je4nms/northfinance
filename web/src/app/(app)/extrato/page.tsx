// Extrato: por mês (com as setas) ou por datas escolhidas, com filtro de ganhos e gastos.
// Tudo fica no endereço (ex.: /extrato?de=2026-09-28&ate=2026-09-28&tipo=expense),
// então dá para voltar, atualizar a página ou mandar o link. ?categoria= mostra só uma categoria.
import { cookies } from "next/headers";
import { ChevronLeft, ChevronRight, FileDown, X } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { Assistant } from "@/components/assistant";
import { Brand } from "@/components/brand";
import { CategoryIcon } from "@/components/category-icon";
import { StatementSkeleton } from "@/components/skeletons";
import { TransactionList } from "@/components/transaction-list";
import { categoryName } from "@/lib/categories";
import * as db from "@/lib/db";
import { isoDate, monthName, monthParam, monthRange, parseMonth, shiftMonth, todayInSaoPaulo, toBRL } from "@/lib/money";
import { AI_DAILY_LIMIT } from "@/lib/assistant";
import { currentMember } from "@/lib/session";

type Params = Record<string, string | string[] | undefined>;

export default function Page({ searchParams }: PageProps<"/extrato">) {
  return (
    <div className="nf-fade-in space-y-4">
      <Brand />
      {/* Lei de Jakob: importar o extrato do banco perto de onde se anota, não só no Menu */}
      <div className="flex items-end justify-between gap-3">
        <h1 className="text-3xl font-extrabold tracking-tight">Extrato</h1>
        <Link href="/importar" className="mb-1 inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-1.5 text-sm font-semibold text-muted hover:text-fg">
          <FileDown size={16} aria-hidden /> Importar do banco
        </Link>
      </div>
      <Suspense fallback={<StatementSkeleton />}>
        <Statement searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function link(params: Params, changes: Params): string {
  const next = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...params, ...changes })) if (typeof v === "string" && v) next.set(k, v);
  const query = next.toString();
  return query ? `/extrato?${query}` : "/extrato";
}

function parseDay(value: unknown): Date | null {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(value + "T00:00:00Z") : null;
}

const pill = (active: boolean) =>
  `rounded-full px-4 py-2 text-sm font-semibold ${active ? "border border-primary bg-primary/15 text-fg" : "border border-line"}`;

async function Statement({ searchParams }: { searchParams: Promise<Params> }) {
  const member = await currentMember();
  const params = await searchParams;
  const hide = (await cookies()).get("nf-hide")?.value === "1";
  const fmt = (cents: number) => (hide ? "R$ •••••" : toBRL(cents));
  const today = todayInSaoPaulo();

  const byDates = params.periodo === "datas";
  const kind = params.tipo === "income" || params.tipo === "expense" ? params.tipo : null;
  // Vindo do gráfico do Início: só os lançamentos de uma categoria
  const category = typeof params.categoria === "string" && params.categoria ? params.categoria : null;

  let start: Date, end: Date, month: Date | null = null;
  if (byDates) {
    start = parseDay(params.de) ?? shiftMonth(today, 0);
    const last = parseDay(params.ate) ?? today;
    end = new Date(last.getTime() + 86_400_000);
  } else {
    month = parseMonth(typeof params.mes === "string" ? params.mes : undefined, today);
    [start, end] = monthRange(month);
  }

  let transactions = await db.listTransactions(member.email, start, end);
  if (kind) transactions = transactions.filter((t) => t.kind === kind);
  if (category) transactions = transactions.filter((t) => t.category === category);
  // O dinheiro anotado nas Metas aparece em "Todos" (não é ganho nem gasto) e sai do saldo do período
  const saved = kind || category ? [] : await db.listGoalEntries(member.email, start, end);
  const total =
    transactions.reduce((sum, t) => sum + (t.kind === "income" ? t.amountCents : -t.amountCents), 0) -
    saved.reduce((sum, e) => sum + e.amountCents, 0);
  const isCurrentMonth = month?.getTime() === shiftMonth(today, 0).getTime();
  // O balão da IA só aparece quando a chave da IA está configurada e o SQL foi rodado
  const ai = process.env.ANTHROPIC_API_KEY && (await db.aiReady())
    ? { consented: await db.hasAiConsent(member.email), used: await db.aiQuestionsToday(member.email) }
    : null;

  return (
    <div className="space-y-4">
      {ai && <Assistant consented={ai.consented} used={ai.used} limit={AI_DAILY_LIMIT} />}
      <div className="grid grid-cols-2 rounded-2xl bg-card p-1 md:max-w-sm">
        <Link href={link({ tipo: params.tipo }, {})} className={`rounded-xl py-2 text-center font-semibold ${!byDates ? "bg-bg shadow-sm" : "text-muted"}`}>Por mês</Link>
        <Link href={link({ tipo: params.tipo }, { periodo: "datas" })} className={`rounded-xl py-2 text-center font-semibold ${byDates ? "bg-bg shadow-sm" : "text-muted"}`}>Escolher datas</Link>
      </div>

      {byDates ? (
        <form className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="periodo" value="datas" />
          {kind && <input type="hidden" name="tipo" value={kind} />}
          <label className="min-w-0 flex-1">
            <span className="text-sm text-muted">De</span>
            <input type="date" name="de" defaultValue={isoDate(start)} max={isoDate(today)} className="mt-1 w-full rounded-xl bg-card px-3 py-2.5" />
          </label>
          <label className="min-w-0 flex-1">
            <span className="text-sm text-muted">Até</span>
            <input type="date" name="ate" defaultValue={isoDate(new Date(end.getTime() - 86_400_000))} max={isoDate(today)} className="mt-1 w-full rounded-xl bg-card px-3 py-2.5" />
          </label>
          <button className="rounded-xl bg-primary px-4 py-2.5 font-semibold text-white">Ver</button>
        </form>
      ) : (
        <nav className="flex items-center justify-center gap-4 font-bold">
          <Link href={link(params, { mes: monthParam(shiftMonth(month!, -1)) })} aria-label="Mês anterior" className="rounded-full p-1.5 text-muted hover:bg-card"><ChevronLeft size={20} /></Link>
          <span>{monthName(month!)}</span>
          {isCurrentMonth ? (
            <span className="p-1.5 text-muted/40"><ChevronRight size={20} /></span>
          ) : (
            <Link href={link(params, { mes: monthParam(shiftMonth(month!, 1)) })} aria-label="Próximo mês" className="rounded-full p-1.5 text-muted hover:bg-card"><ChevronRight size={20} /></Link>
          )}
        </nav>
      )}

      {category && (
        <Link href={link(params, { categoria: undefined })} className="inline-flex items-center gap-2 rounded-full bg-card py-1.5 pr-3 pl-1.5 text-sm font-semibold">
          <CategoryIcon category={category} size={26} />
          {categoryName(category)}
          <X size={16} className="text-muted" aria-label="Tirar filtro" />
        </Link>
      )}

      <div className="flex gap-2">
        <Link href={link(params, { tipo: undefined })} className={pill(!kind)}>Todos</Link>
        <Link href={link(params, { tipo: "income" })} className={pill(kind === "income")}>Ganhos</Link>
        <Link href={link(params, { tipo: "expense" })} className={pill(kind === "expense")}>Gastos</Link>
      </div>

      {transactions.length + saved.length > 0 ? (
        <>
          <p className="text-sm text-muted">
            {transactions.length + saved.length} {transactions.length + saved.length === 1 ? "lançamento" : "lançamentos"} · saldo do período: <b className="text-fg">{fmt(total)}</b>
          </p>
          <TransactionList transactions={transactions} saved={saved} today={today} fmt={fmt} />
        </>
      ) : (
        <p className="rounded-3xl bg-card p-4 text-muted">Nenhum lançamento nesse período.</p>
      )}
    </div>
  );
}
