// Menu no estilo "perfil": foto, nome e as opções em blocos
import { Bell, ChevronRight, Gift, Compass, Download, Info, LogOut, MessageSquare, Upload, UserPlus } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { leave } from "@/app/actions";
import { LoadingLogo } from "@/components/loading-logo";
import { DeleteAccountButton } from "@/components/delete-account";
import { ChristmasToggle } from "@/components/christmas";
import { CopyButton, FeedbackForm } from "@/components/menu-client";
import { NotificationsPanel } from "@/components/notifications";
import { christmasOf } from "@/lib/christmas";
import * as db from "@/lib/db";
import { todayInSaoPaulo } from "@/lib/money";
import { pushConfigured } from "@/lib/push";
import { currentMember } from "@/lib/session";

// Endereço do app no convite (na Vercel dá para trocar pela variável APP_URL)
const APP_URL = process.env.APP_URL || "https://northfinance.vercel.app";

export default function Page({ searchParams }: PageProps<"/menu">) {
  return (
    <Suspense fallback={<LoadingLogo fullScreen />}>
      <Menu searchParams={searchParams} />
    </Suspense>
  );
}

async function Menu({ searchParams }: { searchParams: PageProps<"/menu">["searchParams"] }) {
  const member = await currentMember();
  const params = await searchParams;
  const invite =
    "Oi! Estou usando o NorthFinance para organizar minhas finanças. " +
    `Entra com a sua conta Google: ${APP_URL} Código de convite: ${process.env.INVITE_CODE ?? ""}`;
  const card = "space-y-3 rounded-3xl bg-card p-4";
  // A seção só aparece com as chaves configuradas na Vercel e o SQL rodado
  const notifications = pushConfigured() && (await db.notificationsReady());
  // "Apagar minha conta" aparece depois do SQL web/sql/apagar-conta.sql
  const deletion = await db.deletionReady();

  return (
    <div className="nf-fade-in mx-auto max-w-[520px] space-y-4">
      <header className="flex flex-col items-center gap-2 pt-2 pb-2 text-center">
        {member.image ? (
          <img src={member.image} alt="" referrerPolicy="no-referrer" className="h-24 w-24 rounded-full object-cover ring-4 ring-white/15" />
        ) : (
          <span className="flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-tr from-[#1e4fd6] to-[#22c55e] text-4xl font-bold text-white">
            {member.firstName[0]?.toUpperCase()}
          </span>
        )}
        <h1 className="text-2xl font-extrabold">{member.name}</h1>
        <p className="text-sm text-muted">{member.email}</p>
      </header>

      {params.curtiu && (
        <p className="rounded-3xl bg-primary/15 p-4 font-semibold">Que bom que você está curtindo! Que tal convidar um amigo?</p>
      )}

      <section className={card}>
        <h2 className="flex items-center gap-2 font-bold"><UserPlus size={18} className="text-primary" /> Convidar alguém</h2>
        <p className="text-sm text-muted">A mensagem já vai com o link e o código de convite.</p>
        <p className="rounded-2xl bg-bg p-3 text-sm">{invite}</p>
        <div className="flex gap-2">
          <CopyButton text={invite} />
          <a href={`https://wa.me/?text=${encodeURIComponent(invite)}`} target="_blank" rel="noreferrer" className="flex-1 rounded-2xl bg-primary py-3 text-center font-semibold text-white">
            WhatsApp
          </a>
        </div>
      </section>

      {notifications && (
        <section id="notificacoes" className={card}>
          <h2 className="flex items-center gap-2 font-bold"><Bell size={18} className="text-primary" /> Notificações</h2>
          <NotificationsPanel publicKey={process.env.VAPID_PUBLIC_KEY!} />
        </section>
      )}

      <section className={card}>
        <h2 className="flex items-center gap-2 font-bold"><Download size={18} className="text-primary" /> Seus dados</h2>
        <p className="text-sm text-muted">
          Os seus dados são seus. Traga o extrato do seu banco de uma vez, ou baixe uma planilha com todos os lançamentos e o que você guardou nas metas (abre no Excel e no Google Planilhas).
        </p>
        <Link href="/importar" className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 font-semibold text-white">
          <Upload size={18} /> Importar extrato do banco
        </Link>
        <a href="/api/exportar" download className="flex w-full items-center justify-center gap-2 rounded-2xl border border-line py-3 font-semibold">
          <Download size={18} /> Baixar meus dados
        </a>
        {deletion && <DeleteAccountButton />}
      </section>

      <section id="sugestao" className={card}>
        <h2 className="flex items-center gap-2 font-bold"><MessageSquare size={18} className="text-primary" /> Enviar sugestão</h2>
        <FeedbackForm />
      </section>

      {christmasOf(todayInSaoPaulo()) && (
        <section className={card}>
          <h2 className="flex items-center gap-2 font-bold"><Gift size={18} className="text-primary" /> Tema de Natal</h2>
          <ChristmasToggle />
        </section>
      )}

      <section className={card}>
        <h2 className="flex items-center gap-2 font-bold"><Info size={18} className="text-primary" /> Sobre o NorthFinance</h2>
        <p className="text-sm text-muted">O app de finanças mais simples que existe: anote o que entra e o que sai, e veja para onde o dinheiro está indo.</p>
        <Link href="/?tour=1" className="flex items-center justify-between text-sm font-semibold text-primary"><span className="flex items-center gap-2"><Compass size={16} /> Ver o tour do app</span> <ChevronRight size={16} /></Link>
        <Link href="/termos" className="flex items-center justify-between text-sm font-semibold text-primary">Termos de uso <ChevronRight size={16} /></Link>
        <Link href="/privacidade" className="flex items-center justify-between text-sm font-semibold text-primary">Política de privacidade <ChevronRight size={16} /></Link>
      </section>

      <form action={leave}>
        <button className="flex w-full items-center justify-center gap-2 rounded-3xl border border-line py-3.5 font-semibold text-expense"><LogOut size={18} /> Sair</button>
      </form>
    </div>
  );
}
