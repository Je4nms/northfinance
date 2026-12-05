// Baixa a planilha com todos os lançamentos e as anotações das metas da pessoa logada.
import * as db from "@/lib/db";
import { buildCsv } from "@/lib/export";
import { isoDate, todayInSaoPaulo } from "@/lib/money";
import { currentUser } from "@/lib/session";

export async function GET() {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Entre na sua conta para baixar os seus dados." }, { status: 401 });
  if (!(await db.isMember(user.email))) return Response.json({ error: "Você precisa de um convite." }, { status: 403 });

  const start = new Date(Date.UTC(2000, 0, 1));
  // Até bem no futuro: entram também as parcelas que ainda vão cair
  const end = new Date(Date.UTC(2100, 0, 1));
  const [transactions, entries] = await Promise.all([
    db.listTransactions(user.email, start, end),
    db.listGoalEntries(user.email, start, end),
  ]);
  const file = `northfinance-meus-dados-${isoDate(todayInSaoPaulo())}.csv`;
  return new Response(buildCsv(transactions, entries), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${file}"`,
      "Cache-Control": "no-store",
    },
  });
}
