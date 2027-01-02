// Enquanto a tela carrega: o topo já aparece como é, e o miolo em esqueleto
import { FileDown } from "lucide-react";
import Link from "next/link";

import { Brand } from "@/components/brand";
import { StatementSkeleton } from "@/components/skeletons";

export default function Loading() {
  return (
    <div className="space-y-4">
      <Brand />
      <div className="flex items-end justify-between gap-3">
        <h1 className="text-3xl font-extrabold tracking-tight">Extrato</h1>
        <Link href="/importar" className="mb-1 inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-1.5 text-sm font-semibold text-muted hover:text-fg">
          <FileDown size={16} aria-hidden /> Importar do banco
        </Link>
      </div>
      <StatementSkeleton />
    </div>
  );
}
