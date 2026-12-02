"use client";
// "Apagar minha conta": a linha do Menu (com a janela de confirmação) e a tela de recuperar.
// Ao pedir, a conta fica 3 dias guardada: entrando de novo, dá para recuperar tudo.
import { RotateCcw, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";

import { deleteAccountImmediately, recoverAccount, requestAccountDeletion } from "@/app/actions";
import { Sheet } from "@/components/sheet";

/** Linha discreta no fim de "Seus dados", que abre a confirmação. */
export function DeleteAccountButton() {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        className="flex w-full items-center justify-center gap-2 py-2 text-sm font-semibold text-expense">
        <Trash2 size={16} /> Apagar minha conta
      </button>
      {open && (
        <Sheet title="Apagar sua conta?" onClose={() => !pending && setOpen(false)}>
          <div className="space-y-4 pb-1">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-expense/15 text-expense"><Trash2 size={22} /></span>
            <p className="text-muted">
              Seus gastos, ganhos, contas a pagar, metas e configurações serão apagados.
            </p>
            <p className="rounded-2xl bg-card p-3.5 text-sm">
              <b>Você tem 3 dias para mudar de ideia.</b> Se mudar, é só entrar de novo com o Google e tocar em &ldquo;Recuperar&rdquo;.
              Se não recuperar nesse prazo, tudo será apagado para sempre.
            </p>
            <p className="text-sm text-muted">
              Quer guardar uma cópia antes?{" "}
              <a href="/api/exportar" download className="font-semibold text-primary underline">Baixar planilha</a>
            </p>
            <button type="button" disabled={pending} onClick={() => start(() => requestAccountDeletion())}
              className="w-full rounded-2xl bg-expense py-4 text-lg font-bold text-white disabled:opacity-60">
              {pending ? "Apagando..." : "Sim, apagar minha conta"}
            </button>
            <button type="button" disabled={pending} onClick={() => setOpen(false)} className="w-full py-2 font-semibold text-muted">
              Cancelar
            </button>
          </div>
        </Sheet>
      )}
    </>
  );
}

/** Tela de quem entrou de novo nos 3 dias: recuperar (o principal) ou apagar agora (discreto, com confirmação). */
export function DeletionChoice({ firstName, days }: { firstName: string; days: number }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  return (
    <div className="text-center">
      <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/15 text-primary"><RotateCcw size={30} /></span>
      <h1 className="mt-4 text-3xl font-extrabold">Oi, {firstName}!</h1>
      <p className="mt-2 text-muted">
        Sua conta será apagada {days === 1 ? <b className="text-fg">amanhã</b> : <>em <b className="text-fg">{days} dias</b></>}.
        Mudou de ideia? Seus dados ainda estão guardados.
      </p>
      <button type="button" disabled={pending} onClick={() => start(() => recoverAccount())}
        className="mt-6 w-full rounded-2xl bg-primary py-4 text-lg font-bold text-white disabled:opacity-60">
        {pending && !confirming ? "Recuperando..." : "Recuperar minha conta"}
      </button>
      {confirming ? (
        <div className="nf-fade-in mt-4 rounded-2xl bg-card p-4">
          <p className="font-semibold">Apagar tudo agora, para sempre?</p>
          <div className="mt-3 flex gap-2">
            <button type="button" disabled={pending} onClick={() => setConfirming(false)} className="flex-1 rounded-xl py-2.5 font-semibold text-muted">Voltar</button>
            <button type="button" disabled={pending} onClick={() => start(() => deleteAccountImmediately())}
              className="flex-1 rounded-xl bg-expense py-2.5 font-semibold text-white disabled:opacity-60">
              {pending ? "Apagando..." : "Apagar agora"}
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setConfirming(true)} className="mt-3 w-full py-2 text-sm font-semibold text-muted">
          Apagar agora
        </button>
      )}
    </div>
  );
}
