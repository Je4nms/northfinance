"use client";
// Primeira vez: o código de convite. Depois disso, a pessoa entra direto.
import Link from "next/link";
import { startTransition, useActionState, useState } from "react";

import { acceptInvite, leave, type FormState } from "@/app/actions";

export default function Page() {
  const [state, action, pending] = useActionState<FormState, FormData>(acceptInvite, {});
  // Envia pelo onSubmit (e não pelo action do form) para o React não limpar o código e a caixinha se der erro
  const [code, setCode] = useState("");
  const [agreed, setAgreed] = useState(false);
  return (
    <main className="nf-glow relative isolate mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-5 px-6">
      <img src="/logo.svg" alt="" className="h-16 w-16" />
      <div>
        <h1 className="text-3xl font-extrabold">Falta só uma coisa</h1>
        <p className="mt-1 text-muted">Digite o código de convite que você recebeu.</p>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => action(data)); }} className="space-y-3">
        <input name="code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Código do convite" autoCapitalize="characters" required className="w-full rounded-2xl bg-card px-4 py-4 text-lg font-semibold tracking-widest outline-none" />
        <label className="flex items-start gap-3 text-sm text-muted">
          <input type="checkbox" name="termos" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} required className="mt-0.5 h-5 w-5 flex-none accent-primary" />
          <span>
            Li e aceito os <Link href="/termos" target="_blank" className="font-semibold text-primary underline">Termos de uso</Link> e a{" "}
            <Link href="/privacidade" target="_blank" className="font-semibold text-primary underline">Política de privacidade</Link>.
          </span>
        </label>
        {state.error && <p className="font-semibold text-expense">{state.error}</p>}
        <button disabled={pending} className="w-full rounded-2xl bg-primary py-4 font-bold text-white disabled:opacity-60">Continuar</button>
      </form>
      <form action={leave}>
        <button className="text-sm text-muted underline">Entrar com outra conta</button>
      </form>
    </main>
  );
}
