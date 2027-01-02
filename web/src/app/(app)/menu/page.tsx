// Menu no estilo "perfil": foto, nome e uma lista curta de opções (cada uma abre ali mesmo ou leva para a sua tela)
import { Bell, ChevronDown, ChevronRight, Compass, Download, Gift, Info, LogOut, MessageSquare, Upload, UserPlus } from "lucide-react";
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

      {/* Hick e Miller: uma lista curta de linhas. Cada uma abre ali mesmo ou leva para a sua tela. */}
      <nav aria-label="Opções" className="divide-y divide-line overflow-hidden rounded-3xl bg-card">
        <Row icon={UserPlus} title="Convidar alguém" hint="Mensagem pronta com o link e o código" open={params.curtiu !== undefined}>
          <p className="rounded-2xl bg-bg p-3 text-sm">{invite}</p>
          <div className="flex gap-2">
            <CopyButton text={invite} />
            <a href={`https://wa.me/?text=${encodeURIComponent(invite)}`} target="_blank" rel="noreferrer" className="flex-1 rounded-2xl bg-primary py-3 text-center font-semibold text-white">
              WhatsApp
            </a>
          </div>
        </Row>
        <LinkRow icon={Upload} title="Importar extrato do banco" hint="Traga os lançamentos de uma vez" href="/importar" />
        <LinkRow icon={Download} title="Baixar meus dados" hint="Planilha para Excel e Google Planilhas" href="/api/exportar" download />
        {notifications && (
          <Row icon={Bell} id="notificacoes" title="Notificações" hint="Avisos de contas e do limite" open={params.abrir === "notificacoes"}>
            <NotificationsPanel publicKey={process.env.VAPID_PUBLIC_KEY!} />
          </Row>
        )}
        <Row icon={MessageSquare} id="sugestao" title="Enviar sugestão" hint="O que deixaria o app melhor?" open={params.abrir === "sugestao"}>
          <FeedbackForm />
        </Row>
        {christmasOf(todayInSaoPaulo()) && (
          <Row icon={Gift} title="Tema de Natal" hint="Ligar ou desligar a capa de Natal">
            <ChristmasToggle />
          </Row>
        )}
        <LinkRow icon={Compass} title="Ver o tour do app" hint="Um passeio rápido pelas telas" href="/?tour=1" />
        <Row icon={Info} title="Sobre o NorthFinance" hint="Termos de uso e privacidade">
          <p className="text-sm text-muted">O app de finanças mais simples que existe: anote o que entra e o que sai, e veja para onde o dinheiro está indo.</p>
          <Link href="/termos" className="flex items-center justify-between text-sm font-semibold text-primary">Termos de uso <ChevronRight size={16} /></Link>
          <Link href="/privacidade" className="flex items-center justify-between text-sm font-semibold text-primary">Política de privacidade <ChevronRight size={16} /></Link>
        </Row>
      </nav>

      {/* Ações sérias ficam separadas, no fim */}
      <div className="space-y-1 pt-4">
        <form action={leave}>
          <button className="flex w-full items-center justify-center gap-2 rounded-3xl border border-line py-3.5 font-semibold"><LogOut size={18} /> Sair</button>
        </form>
        {deletion && <DeleteAccountButton />}
      </div>
    </div>
  );
}

type Icon = typeof Info;

function RowHead({ icon: Icon, title, hint }: { icon: Icon; title: string; hint: string }) {
  return (
    <>
      <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-primary/12 text-primary"><Icon size={19} aria-hidden /></span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="block truncate text-sm text-muted">{hint}</span>
      </span>
    </>
  );
}

/** Linha que abre ali mesmo (sem trocar de tela). */
function Row({ icon, title, hint, id, open, children }: { icon: Icon; title: string; hint: string; id?: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details id={id} open={open} className="group scroll-mt-6">
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3.5 [&::-webkit-details-marker]:hidden">
        <RowHead icon={icon} title={title} hint={hint} />
        <ChevronDown size={18} className="flex-none text-muted transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="space-y-3 px-4 pb-4">{children}</div>
    </details>
  );
}

/** Linha que leva para outra tela (ou baixa um arquivo). */
function LinkRow({ icon, title, hint, href, download }: { icon: Icon; title: string; hint: string; href: string; download?: boolean }) {
  const inner = (<><RowHead icon={icon} title={title} hint={hint} /><ChevronRight size={18} className="flex-none text-muted" aria-hidden /></>);
  const cls = "flex items-center gap-3 px-4 py-3.5 hover:bg-bg/40";
  return download ? <a href={href} download className={cls}>{inner}</a> : <Link href={href} className={cls}>{inner}</Link>;
}
