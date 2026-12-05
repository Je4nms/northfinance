import { Suspense } from "react";

import { TransactionForm } from "@/components/transaction-form";
import { Brand } from "@/components/brand";
import { LoadingLogo } from "@/components/loading-logo";
import * as db from "@/lib/db";
import { categoryName, favoriteExpenseCategories } from "@/lib/categories";
import { isoDate, shiftMonth, todayInSaoPaulo } from "@/lib/money";
import { pushConfigured } from "@/lib/push";
import { currentMember } from "@/lib/session";

export default function Page({ searchParams }: PageProps<"/anotar">) {
  return (
    <div className="nf-fade-in space-y-5">
      <Brand />
      <h1 className="text-3xl font-extrabold tracking-tight">Anotar</h1>
      <Suspense fallback={<LoadingLogo />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Form({ searchParams }: { searchParams: PageProps<"/anotar">["searchParams"] }) {
  const member = await currentMember();
  const params = await searchParams;
  const today = todayInSaoPaulo();
  const [bills, recurring, mostUsed, phrasesOn, canSplit, installments, custom, canCreate] = await Promise.all([
    db.listBills(member.email),
    db.listRecurring(member.email),
    db.topExpenseCategories(member.email, shiftMonth(today, -3)),
    // "Escreva do seu jeito" só aparece com a chave da IA e a tabela do limite criadas
    process.env.ANTHROPIC_API_KEY ? db.phrasesReady() : false,
    // "Parcelado" só aparece depois do SQL web/sql/parcelas.sql
    db.installmentsReady(),
    db.listInstallmentPurchases(member.email, today),
    // Categorias que a pessoa criou; "+ Nova" só aparece depois do SQL web/sql/categorias.sql
    db.listCustomCategories(member.email),
    db.customCategoriesReady(),
  ]);
  return (
    <TransactionForm
      today={isoDate(today)}
      startKind={params.tipo === "conta" ? "bill" : undefined}
      bills={bills.map(({ id, name, amountCents, category, dueDay }) => ({ id, name, amountCents, category, dueDay }))}
      recurring={recurring.map((r) => ({
        id: r.id, kind: r.kind, name: r.description || categoryName(r.category), amountCents: r.amountCents, category: r.category, dayOfMonth: r.dayOfMonth,
      }))}
      favorites={favoriteExpenseCategories(mostUsed)}
      canSplit={canSplit}
      custom={custom}
      canCreate={canCreate}
      installments={installments.map(({ group, name, category, total, paid, remainingCents }) => ({ group, name, category, total, paid, remainingCents }))}
      quick={phrasesOn ? { consented: await db.hasAiConsent(member.email) } : undefined}
      pushKey={pushConfigured() && (await db.notificationsReady()) ? process.env.VAPID_PUBLIC_KEY : undefined}
    />
  );
}
