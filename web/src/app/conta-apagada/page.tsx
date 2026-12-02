// Quem pediu para apagar a conta cai aqui ao entrar de novo, nos 3 dias em que ainda dá para recuperar.
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { DeletionChoice } from "@/components/delete-account";
import { LoadingLogo } from "@/components/loading-logo";
import * as db from "@/lib/db";
import { currentUser } from "@/lib/session";

export default function Page() {
  return (
    <main className="nf-glow relative isolate mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-5 px-6">
      <Suspense fallback={<LoadingLogo />}>
        <Content />
      </Suspense>
    </main>
  );
}

async function Content() {
  const user = await currentUser();
  if (!user) redirect("/entrar");
  const status = await db.memberStatus(user.email);
  if (status === "active") redirect("/");
  if (status === "none") redirect("/convite");
  const days = (await db.deletionDaysLeft(user.email)) ?? 1;
  return <DeletionChoice firstName={user.firstName} days={days} />;
}
