// Apresentação do NorthFinance (bússola 3D e capítulos) para quem ainda não entrou. Quem já está logado vai direto para o app.
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Landing } from "@/components/landing";
import { SiteThemeScript } from "@/components/site-theme";
import { currentUser } from "@/lib/session";

import "./bussola.css";

export const metadata: Metadata = {
  title: "NorthFinance · Seu dinheiro, com direção",
  description: "Anote em segundos, veja para onde vai cada real e chegue nas suas metas.",
};

export default function Page() {
  return (
    <>
      <SiteThemeScript />
      <Suspense>
        <AlreadyIn />
      </Suspense>
      <Landing />
    </>
  );
}

async function AlreadyIn() {
  if (await currentUser()) redirect("/");
  return null;
}
