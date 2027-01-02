// Início: saudação, saldo do mês, limite do mês, para onde foi o dinheiro e últimos lançamentos
import { ChevronLeft, ChevronRight, Eye, EyeOff, ShoppingBag, Target, TrendingDown, TrendingUp } from "lucide-react";
import { cookies } from "next/headers";
import Link from "next/link";
import { Suspense } from "react";

import { answerEnjoying, saveGoal, toggleValues } from "@/app/actions";
import { AnimatedNumber } from "@/components/animated-number";
import { MoneyInput } from "@/components/money-input";
import { BillsSheet, type SheetBill } from "@/components/bills-sheet";
import { SavingsSheet } from "@/components/savings-sheet";
import { ChristmasHero } from "@/components/christmas";
import { NewYearCard, RetroCard } from "@/components/new-year";
import { FirstSteps, MonthRecap } from "@/components/home-cards";
import { CategoryChart } from "@/components/category-chart";
import { DailyChart } from "@/components/daily-chart";
import { LoadingLogo } from "@/components/loading-logo";
import { PushOffer } from "@/components/notifications";
import { Tour } from "@/components/tour";
import { TransactionList } from "@/components/transaction-list";
import { categoryColor, categoryName } from "@/lib/categories";
import * as db from "@/lib/db";
import { centsToInput, dueLabel, greeting, isoDate, monthName, monthParam, monthRange, parseMonth, shiftMonth, todayInSaoPaulo, toBRL } from "@/lib/money";
import { pushConfigured } from "@/lib/push";
import { blackFridayOf } from "@/lib/black-friday";
import { christmasOf } from "@/lib/christmas";
import { newYearOf } from "@/lib/new-year";
import { savingsFor } from "@/lib/savings";
import { currentMember } from "@/lib/session";

export default function Page({ searchParams }: PageProps<"/">) {
  return (
    <Suspense fallback={<LoadingLogo fullScreen />}>
      <Home searchParams={searchParams} />
    </Suspense>
  );
}

async function Home({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const member = await currentMember();
  const params = await searchParams;
  const hide = (await cookies()).get("nf-hide")?.value === "1";
  const fmt = (cents: number) => (hide ? "R$ •••••" : toBRL(cents));

  const today = todayInSaoPaulo();
  const month = parseMonth(typeof params.mes === "string" ? params.mes : undefined, today);
  const isCurrentMonth = month.getTime() === shiftMonth(today, 0).getTime();
  const [start, end] = monthRange(month);

  // Antes de mostrar o mês, lança os gastos fixos que já venceram
  await db.runRecurring(member.email, today);

  // Comparação com o mês anterior, no mesmo período (do dia 1 até o mesmo dia)
  const previous = shiftMonth(month, -1);
  const sameDay = isCurrentMonth ? today.getUTCDate() : 31;
  const previousEnd = new Date(Math.min(
    Date.UTC(previous.getUTCFullYear(), previous.getUTCMonth(), sameDay + 1),
    Date.UTC(previous.getUTCFullYear(), previous.getUTCMonth() + 1, 1),
  ));


  const [totals, byCategory, recent, goal, askEnjoying, byDay, previousSpent, bills, savings, saved, previousByCategory] = await Promise.all([
    db.monthTotals(member.email, start, end),
    db.expensesByCategory(member.email, start, end),
    db.listTransactions(member.email, start, end),
    db.getGoal(member.email),
    db.shouldAskEnjoying(member.email),
    db.expensesByDay(member.email, start, end),
    db.expensesBetween(member.email, previous, previousEnd),
    isCurrentMonth ? db.listBills(member.email) : Promise.resolve([]),
    isCurrentMonth ? savingsFor(member.email, today) : Promise.resolve(null),
    db.savedBetween(member.email, start, end),
    db.expensesByCategory(member.email, previous, previousEnd),
  ]);
  // Embaixo do saldo aparece no máximo UMA linha: conta vencendo tem prioridade sobre "Sobrou dinheiro?"
  const sheetBills = bills.map((b) => toSheetBill(b, today));
  const billDue = sheetBills.some((b) => b.tone !== "later");
  // Black Friday (sexta a segunda): quanto já foi gasto desde sexta. Some sozinho na terça.
  const bfStart = isCurrentMonth ? blackFridayOf(today) : null;
  const bfSpent = bfStart && !billDue ? await db.expensesBetween(member.email, bfStart, new Date(today.getTime() + 86_400_000)) : null;
  // O que foi guardado nas Metas não é gasto, mas também não está mais livre
  const balance = totals.income - totals.expense - saved;

  // Natal (dezembro): o topo fica dentro da capa verde
  const christmas = isCurrentMonth ? christmasOf(today) : null;
  // Janeiro: "Seu novo norte" e, para quem usou o app no ano passado, a retrospectiva
  const newYear = isCurrentMonth ? newYearOf(today) : null;
  const retro = newYear ? await db.yearSummary(member.email, newYear - 1) : null;
  // "Comece em 3 passos": some sozinho quando tudo estiver feito
  const steps = isCurrentMonth ? await db.firstSteps(member.email) : null;
  // Primeiros 5 dias do mês: o mês que passou em 3 números (só se houve movimento)
  let recap: import("@/components/home-cards").MonthRecapData | null = null;
  if (isCurrentMonth && today.getUTCDate() <= 5) {
    const last = shiftMonth(today, -1);
    const [ls, le] = monthRange(last);
    const [lt, lc, lsaved] = await Promise.all([db.monthTotals(member.email, ls, le), db.expensesByCategory(member.email, ls, le), db.savedBetween(member.email, ls, le)]);
    if (lt.income > 0 || lt.expense > 0) {
      const left = lt.income - lt.expense - lsaved;
      recap = {
        id: `mes-${monthParam(last)}`, monthWord: monthName(last).split(" ")[0].toLowerCase(),
        left: fmt(left), positive: left >= 0, top: lc[0] ? categoryName(lc[0].category) : "Nenhum", saved: fmt(lsaved),
      };
    }
  }
  // Topo: foto, saudação e o olho que esconde os valores
  const top = (
    <header className="flex items-center gap-3.5">
        {member.image ? (
          <img src={member.image} alt="" referrerPolicy="no-referrer" className="h-13 w-13 rounded-full object-cover ring-3 ring-white/15" />
        ) : (
          <span className="flex h-13 w-13 items-center justify-center rounded-full bg-gradient-to-tr from-[#1e4fd6] to-[#22c55e] text-xl font-bold text-white">
            {member.firstName[0]?.toUpperCase()}
          </span>
        )}
        <p className="flex-1 text-2xl leading-tight tracking-tight">
          {greeting()},<br />
          <b className="font-extrabold">{member.firstName}</b>
        </p>
        <form action={toggleValues}>
          <button data-tour="olho" aria-label={hide ? "Mostrar valores" : "Esconder valores"} className="flex h-13 w-13 items-center justify-center rounded-full border border-line bg-bg/60 backdrop-blur">
            {hide ? <EyeOff size={24} /> : <Eye size={24} />}
          </button>
        </form>
      </header>
  );

  return (
    <div className="nf-fade-in space-y-5">
      <Tour autoStart={params.tour === "1"} />
      {pushConfigured() && (await db.notificationsReady()) && <PushOffer publicKey={process.env.VAPID_PUBLIC_KEY!} />}
      {christmas ? <ChristmasHero message={christmas}>{top}</ChristmasHero> : top}


      <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
        <div className="space-y-5">
          {/* Troca de mês */}
          <nav className="flex items-center justify-center gap-4 font-bold">
            <Link href={`/?mes=${monthParam(shiftMonth(month, -1))}`} aria-label="Mês anterior" className="rounded-full p-1.5 text-muted hover:bg-card"><ChevronLeft size={20} /></Link>
            <span>{monthName(month)}</span>
            {isCurrentMonth ? (
              <span className="p-1.5 text-muted/40"><ChevronRight size={20} /></span>
            ) : (
              <Link href={`/?mes=${monthParam(shiftMonth(month, 1))}`} aria-label="Próximo mês" className="rounded-full p-1.5 text-muted hover:bg-card"><ChevronRight size={20} /></Link>
            )}
          </nav>

          <section data-tour="saldo">
            <p className="text-sm text-muted">Sobrou no mês</p>
            <p className="text-5xl leading-tight font-extrabold tracking-tight tabular-nums"><AnimatedNumber cents={balance} hidden={hide} /></p>
          </section>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-3xl bg-card p-4">
              <p className="text-sm text-muted">Ganhos</p>
              <p className="text-xl font-bold text-income">{fmt(totals.income)}</p>
            </div>
            <div className="rounded-3xl bg-card p-4">
              <p className="text-sm text-muted">Gastos</p>
              <p className="text-xl font-bold text-expense">{fmt(totals.expense)}</p>
            </div>
          </div>

          {bills.length > 0 && <BillsSheet bills={sheetBills} hide={hide} todayLabel={isoDate(today).slice(8, 10) + "/" + isoDate(today).slice(5, 7)} />}
          {bfStart && bfSpent !== null && <BlackFriday spent={bfSpent} sinceToday={bfStart.getTime() === today.getTime()} fmt={fmt} />}
          {savings && <SavingsSheet savings={{ ...savings, visible: savings.visible && !billDue && bfSpent === null }} hide={hide} />}

          {/* "Comece em 3 passos" vem primeiro; enquanto estiver aberto, os outros cartões grandes esperam */}
          {steps && !(steps.expense && goal !== null && steps.meta) && (
            <>
              <style>{`html:not([data-ny-closed~="passos"]) :is([data-ny^="retro-"],[data-ny^="norte-"],[data-ny^="mes-"]){display:none}`}</style>
              <FirstSteps steps={{ expense: steps.expense, limit: goal !== null, meta: steps.meta }} />
            </>
          )}

          {/* Um aviso grande por vez: a retrospectiva (se houver) vem antes. O "Seu novo norte" só aparece
              depois que ela for fechada (o fechar marca html[data-ny-closed], então a troca é na hora). */}
          {newYear && retro && retro.entries > 0 && (
            <>
              <style>{`html:not([data-ny-closed~="retro-${newYear - 1}"]) [data-ny="norte-${newYear}"]{display:none}`}</style>
              <RetroCard data={{ year: newYear - 1, entries: retro.entries, saved: fmt(retro.savedCents), topCategory: retro.topCategory, bestMonth: retro.bestMonth }} />
            </>
          )}
          {newYear && <NewYearCard year={newYear} />}
          {/* O fechamento do mês espera o "Seu novo norte" ser fechado (em janeiro) */}
          {recap && (
            <>
              {newYear && <style>{`html:not([data-ny-closed~="norte-${newYear}"]) [data-ny="${recap.id}"]{display:none}`}</style>}
              <MonthRecap data={recap} />
            </>
          )}

          {/* Comparação só quando diz algo: no mês atual, a partir do dia 7 e com pelo menos R$ 50 no mês anterior */}
          {previousSpent > 0 && totals.expense > 0 && (!isCurrentMonth || (today.getUTCDate() >= 7 && previousSpent >= 5000)) && (
            <Comparison spent={totals.expense} previous={previousSpent} previousMonth={previous} hide={hide} partial={isCurrentMonth} />
          )}

          {isCurrentMonth && !hide && <div id="limite" className="scroll-mt-6"><Goal spent={totals.expense} goal={goal} today={today} /></div>}

          {totals.expense > 0 && <DailyChart byDay={byDay} month={month} today={today} fmt={fmt} />}

          {byCategory.length > 0 && (
            <CategoryChart
              items={byCategory.map((c) => ({
                ...c,
                name: categoryName(c.category),
                color: categoryColor(c.category),
                previousCents: previousByCategory.find((p) => p.category === c.category)?.totalCents ?? 0,
              }))}
              totalCents={totals.expense}
              monthWord={monthName(month).split(" ")[0].toLowerCase()}
              previousWord={monthName(previous).split(" ")[0].toLowerCase()}
              partial={isCurrentMonth}
              hidden={hide}
              extratoBase={`/extrato?mes=${monthParam(month)}&tipo=expense&categoria=`}
            />
          )}
        </div>

        <section>
          <h2 className="font-bold">Últimos lançamentos</h2>
          {recent.length > 0 ? (
            <TransactionList transactions={recent.slice(0, 5)} today={today} fmt={fmt} />
          ) : (
            <p className="mt-3 rounded-3xl bg-card p-4 text-muted">
              Nada anotado neste mês ainda. Toque em <b>Anotar</b> para começar.
            </p>
          )}
        </section>
      </div>

      {/* "Está curtindo?" fica no fim: não compete com o saldo */}
      {askEnjoying && (
        <section className="rounded-3xl border border-line bg-card/70 p-4 backdrop-blur">
          <p className="font-bold">Está curtindo o NorthFinance?</p>
          <p className="text-sm text-muted">A sua opinião ajuda a deixar o app melhor.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <form action={answerEnjoying.bind(null, "sim")}><button className="rounded-xl border border-primary bg-primary/10 px-4 py-2 font-semibold text-primary">Sim, estou curtindo</button></form>
            <form action={answerEnjoying.bind(null, "sugestao")}><button className="rounded-xl border border-line px-4 py-2 font-semibold">Tenho uma sugestão</button></form>
            <form action={answerEnjoying.bind(null, "agora_nao")}><button className="px-3 py-2 text-muted">Agora não</button></form>
          </div>
        </section>
      )}
    </div>
  );
}

/**
 * Limite do mês: anel de progresso (verde até 80%, laranja até 100%, vermelho quando passa),
 * quanto ainda dá para gastar, quanto isso dá por dia e a previsão para o fim do mês.
 */
function Goal({ spent, goal, today }: { spent: number; goal: number | null; today: Date }) {
  const editor = (
    <details className="group">
      <summary className="cursor-pointer list-none text-sm font-semibold text-primary">
        {goal ? "Editar limite" : "Definir"}
      </summary>
      <form action={saveGoal} className="mt-3 flex gap-2">
        <MoneyInput
          name="goal"
          placeholder="Ex.: 1.500,00"
          defaultValue={goal ? centsToInput(goal) : ""}
          className="w-0 min-w-0 flex-1 rounded-xl border border-line bg-bg px-3 py-2"
        />
        <button className="rounded-xl bg-primary px-4 py-2 font-semibold text-white">Salvar</button>
      </form>
      <p className="mt-1 text-sm text-muted">Deixe em branco para tirar o limite.</p>
    </details>
  );

  if (!goal) {
    return (
      <div className="flex items-start gap-3 rounded-3xl border border-dashed border-line p-4">
        <span className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-primary/15 text-primary"><Target size={20} /></span>
        <div className="flex-1">
          <p className="font-bold">Defina um limite para o mês</p>
          <p className="mb-2 text-sm text-muted">Quanto você quer gastar, no máximo? O app te avisa quando estiver chegando perto.</p>
          {editor}
        </div>
      </div>
    );
  }

  const share = spent / goal;
  const tone = share < 0.8 ? "var(--income)" : share <= 1 ? "var(--warning)" : "var(--expense)";
  const daysInMonth = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 0)).getUTCDate();
  const day = today.getUTCDate();
  const daysLeft = daysInMonth - day + 1;
  const left = goal - spent;
  const projection = Math.round((spent / day) * daysInMonth);

  // Anel: um círculo cujo contorno vai "enchendo" conforme o gasto
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const filled = Math.min(share, 1) * circumference;

  return (
    <div className="space-y-4 rounded-3xl bg-card p-4">
      <div className="flex items-center gap-4">
        <div className="relative h-[92px] w-[92px] flex-none">
          <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90">
            <circle cx="40" cy="40" r={radius} fill="none" stroke="var(--border)" strokeWidth="8" />
            <circle cx="40" cy="40" r={radius} fill="none" stroke={tone} strokeWidth="8" strokeLinecap="round"
              strokeDasharray={`${filled} ${circumference}`} />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-lg font-extrabold">{Math.round(share * 100)}%</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted">Limite do mês · {toBRL(goal)}</p>
          {left >= 0 ? (
            <>
              <p className="text-2xl leading-tight font-extrabold">{toBRL(left)}</p>
              <p className="text-sm text-muted">ainda dá para gastar</p>
            </>
          ) : (
            <>
              <p className="text-2xl leading-tight font-extrabold text-expense">{toBRL(-left)}</p>
              <p className="text-sm text-muted">acima do limite</p>
            </>
          )}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 text-sm">
        <div className="rounded-2xl bg-bg/60 p-3">
          <p className="text-muted">Por dia, até o fim do mês</p>
          <p className="font-bold">{left > 0 ? toBRL(Math.floor(left / daysLeft)) : "R$ 0,00"}</p>
        </div>
        <div className="rounded-2xl bg-bg/60 p-3">
          <p className="text-muted">Nesse ritmo, você fecha em</p>
          <p className="font-bold" style={{ color: projection > goal ? "var(--expense)" : undefined }}>{toBRL(projection)}</p>
        </div>
      </div>
      {editor}
    </div>
  );
}

/** "Você gastou 15% menos que no mesmo período de setembro" */
function Comparison({ spent, previous, previousMonth, hide, partial }: {
  spent: number; previous: number; previousMonth: Date; hide: boolean; partial: boolean;
}) {
  const diff = spent - previous;
  const pct = Math.round((Math.abs(diff) / previous) * 100);
  const less = diff <= 0;
  const monthWord = monthName(previousMonth).split(" ")[0].toLowerCase();
  const Icon = less ? TrendingDown : TrendingUp;
  return (
    <div className={`flex items-center gap-3 rounded-3xl p-4 ${less ? "bg-income/10" : "bg-expense/10"}`}>
      <span className={`flex h-10 w-10 flex-none items-center justify-center rounded-full ${less ? "bg-income/20 text-income" : "bg-expense/20 text-expense"}`}>
        <Icon size={20} />
      </span>
      <p className="text-sm">
        Você gastou <b className={less ? "text-income" : "text-expense"}>{pct}% {less ? "a menos" : "a mais"}</b>
        {hide ? "" : ` (${toBRL(Math.abs(diff))})`} que {partial ? "no mesmo período de" : "em"} {monthWord}.
      </p>
    </div>
  );
}

/**
 * Contas a vencer: a linha do Início só aparece quando alguma conta vence em até 3 dias.
 * Vermelho quando já venceu, laranja quando vence hoje ou nos próximos dias.
 */
function toSheetBill(b: db.Bill, today: Date): SheetBill {
  const days = Math.round((b.nextDue.getTime() - today.getTime()) / 86_400_000);
  const tone = days < 0 ? "late" : days === 0 ? "today" : days <= 3 ? "soon" : "later";
  const label = tone === "later" ? `Dia ${b.nextDue.getUTCDate()}` : dueLabel(b.nextDue, today).replace(/^./, (c) => c.toUpperCase());
  return { id: b.id, name: b.name, amountCents: b.amountCents, category: b.category, label, tone };
}

/** Cartão da Black Friday: quanto já gastou desde sexta e duas perguntas antes de comprar. */
function BlackFriday({ spent, sinceToday, fmt }: { spent: number; sinceToday: boolean; fmt: (cents: number) => string }) {
  return (
    <section className="flex gap-3 rounded-2xl border border-[#d4a537]/40 bg-card px-4 py-3">
      <ShoppingBag size={20} className="mt-0.5 flex-none text-[#d4a537]" />
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-bold">Black Friday</p>
        <p>
          {spent > 0
            ? <>Você gastou <b className="text-expense">{fmt(spent)}</b> {sinceToday ? "hoje" : "desde sexta"}.</>
            : <>Você ainda não gastou nada {sinceToday ? "hoje" : "desde sexta"}.</>}
        </p>
        <p className="text-muted">Antes de comprar: precisa mesmo? Cabe no limite do mês?</p>
      </div>
    </section>
  );
}
