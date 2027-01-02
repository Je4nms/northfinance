// Importar extrato: escolher o arquivo do banco (OFX ou CSV do Nubank), conferir e salvar
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { ImportStatement } from "@/components/import-statement";
import { ImportSkeleton } from "@/components/skeletons";
import * as db from "@/lib/db";
import { currentMember } from "@/lib/session";

export default function Page() {
  return (
    <div className="nf-fade-in space-y-5 md:max-w-xl">
      <Link href="/menu" className="inline-flex items-center gap-1 font-semibold text-muted">
        <ChevronLeft size={20} /> Menu
      </Link>
      <Suspense fallback={<ImportSkeleton />}>
        <Import />
      </Suspense>
    </div>
  );
}

async function Import() {
  const member = await currentMember();
  const [expense, income] = await Promise.all([db.allowedCategories(member.email, "expense"), db.allowedCategories(member.email, "income")]);
  return <ImportStatement expenseCategories={expense} incomeCategories={income} />;
}
