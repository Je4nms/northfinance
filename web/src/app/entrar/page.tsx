// Tela de entrada: fundo "aurora" se mexendo e a bússola da logo achando o norte
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";

import { enter } from "@/app/actions";
import { AccessibilityButton } from "@/components/accessibility";
import { BlackFridayBadge } from "@/components/loading-logo";
import { ANIMATED_LOGO } from "@/components/logo-markup";
import { currentUser } from "@/lib/session";

export default function Page({ searchParams }: PageProps<"/entrar">) {
  return (
    <main className="nf-aurora relative isolate flex min-h-dvh flex-col items-center justify-center gap-6 overflow-hidden px-6 text-center">
      {/* Acessibilidade discreta no canto, sem atrapalhar a tela de entrada */}
      <div className="absolute top-[max(1rem,env(safe-area-inset-top))] right-4">
        <AccessibilityButton />
      </div>
      <div className="h-28 w-28" dangerouslySetInnerHTML={{ __html: ANIMATED_LOGO }} />
      <div>
        <h1 className="text-4xl tracking-tight"><b className="font-extrabold">North</b>Finance</h1>
        <p className="mt-2 text-muted">O app de finanças mais simples que existe.</p>
        <div className="mt-3"><BlackFridayBadge /></div>
      </div>
      <Suspense>
        <AlreadyIn />
        <AccountNotice searchParams={searchParams} />
      </Suspense>
      <form action={enter} className="w-full max-w-sm">
        <Suspense>
          <AfterLogin searchParams={searchParams} />
        </Suspense>
        <button className="flex w-full items-center justify-center gap-3 rounded-2xl bg-white py-4 font-bold text-[#1f1f1f] shadow-lg">
          <svg viewBox="0 0 48 48" className="h-5 w-5"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.5z"/></svg>
          Entrar com Google
        </button>
      </form>
      <p className="text-sm text-muted">
        <Link href="/termos" className="underline">Termos de uso</Link> · <Link href="/privacidade" className="underline">Política de privacidade</Link>
      </p>
    </main>
  );
}

// Vindo do simulador (?depois=metas): depois de entrar, vai direto para as Metas
async function AfterLogin({ searchParams }: { searchParams: PageProps<"/entrar">["searchParams"] }) {
  const { depois } = await searchParams;
  return depois === "metas" ? <input type="hidden" name="depois" value="metas" /> : null;
}

// Quem já está logado vai direto para o app
async function AlreadyIn() {
  if (await currentUser()) redirect("/");
  return null;
}

// Depois de apagar a conta: o aviso de que dá para recuperar (3 dias) ou de que já foi apagada
async function AccountNotice({ searchParams }: { searchParams: PageProps<"/entrar">["searchParams"] }) {
  const { conta } = await searchParams;
  if (conta !== "apagando" && conta !== "apagada") return null;
  return (
    <p role="status" className="w-full max-w-sm rounded-2xl bg-card/80 px-4 py-3 text-sm">
      {conta === "apagando" ? (
        <>Sua conta será apagada em <b>3 dias</b>. Mudou de ideia? É só entrar de novo e tocar em <b>Recuperar</b>.</>
      ) : (
        <>Sua conta foi apagada. Obrigado por usar o NorthFinance!</>
      )}
    </p>
  );
}
