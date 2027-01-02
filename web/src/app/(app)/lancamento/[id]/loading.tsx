// Enquanto a tela carrega: o topo já aparece, e o formulário em esqueleto
import { ChevronLeft } from "lucide-react";
import Link from "next/link";

import { FormSkeleton } from "@/components/skeletons";

export default function Loading() {
  return (
    <div className="space-y-5">
      <Link href="/extrato" className="inline-flex items-center gap-1 font-semibold text-muted">
        <ChevronLeft size={20} /> Extrato
      </Link>
      <h1 className="text-3xl font-extrabold tracking-tight">Editar lançamento</h1>
      <FormSkeleton />
    </div>
  );
}
