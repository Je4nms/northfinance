// Enquanto a tela carrega: o "voltar" já aparece, e o miolo em esqueleto
import { ChevronLeft } from "lucide-react";
import Link from "next/link";

import { ImportSkeleton } from "@/components/skeletons";

export default function Loading() {
  return (
    <div className="space-y-5 md:max-w-xl">
      <Link href="/menu" className="inline-flex items-center gap-1 font-semibold text-muted">
        <ChevronLeft size={20} /> Menu
      </Link>
      <ImportSkeleton />
    </div>
  );
}
