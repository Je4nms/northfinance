"use client";
// Tela de erro amigável: aparece no lugar da tela branca se algo quebrar numa página.
// O erro em si vai para os logs da Vercel (ver instrumentation.ts), sem dados pessoais.
import Link from "next/link";

export default function Erro({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-[70dvh] max-w-[420px] flex-col items-center justify-center gap-3 px-6 text-center">
      <p className="text-[11px] font-bold tracking-[0.18em] text-muted uppercase">Ops</p>
      <h1 className="text-2xl font-extrabold tracking-tight">Algo deu errado</h1>
      <p className="text-muted">Os seus dados estão seguros. Tente de novo em alguns segundos.</p>
      <div className="mt-3 grid w-full gap-2">
        <button type="button" onClick={reset} className="rounded-2xl bg-primary py-3.5 font-bold text-white">Tentar de novo</button>
        <Link href="/" className="py-2.5 font-semibold text-muted">Voltar para o início</Link>
      </div>
    </main>
  );
}
