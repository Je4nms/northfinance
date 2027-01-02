// Janela "Atualizamos os Termos": aparece uma vez para quem ainda não aceitou a versão atual
// dos Termos de uso e da Política de privacidade (lib/legal.ts). Some depois do aceite.
import Link from "next/link";

import { acceptCurrentTerms } from "@/app/actions";
import * as db from "@/lib/db";
import { TERMS_VERSION } from "@/lib/legal";
import { currentUser } from "@/lib/session";

export async function TermsGate() {
  const user = await currentUser();
  if (!user || !(await db.termsReady())) return null;
  if ((await db.acceptedTermsVersion(user.email)) === TERMS_VERSION) return null;
  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/55 md:items-center">
      <div role="dialog" aria-modal="true" aria-labelledby="termos-titulo" className="nf-sheet w-full max-w-md rounded-t-[28px] bg-bg px-6 pt-7 pb-[max(1.5rem,env(safe-area-inset-bottom))] md:rounded-[28px]">
        <h2 id="termos-titulo" className="text-2xl font-extrabold tracking-tight">Atualizamos os Termos</h2>
        <p className="mt-2 text-muted">
          Agora o NorthFinance tem <Link href="/termos" className="font-semibold text-primary underline">Termos de uso</Link> e uma{" "}
          <Link href="/privacidade" className="font-semibold text-primary underline">Política de privacidade</Link> mais completa, com quem é o responsável, para que serve cada dado e como pedir os seus direitos.
        </p>
        <p className="mt-2 text-sm text-muted">Nada mudou no jeito que os seus dados são usados.</p>
        <form action={acceptCurrentTerms} className="mt-5">
          <button className="w-full rounded-2xl bg-primary py-4 font-bold text-white">Aceitar e continuar</button>
        </form>
      </div>
    </div>
  );
}
