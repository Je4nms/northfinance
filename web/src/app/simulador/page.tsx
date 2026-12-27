// Simulador de metas: quanto dá pra juntar guardando todo mês. Aberto para todo mundo (logado ou não).
import type { Metadata } from "next";

import { SiteThemeScript } from "@/components/site-theme";
import { Simulator } from "@/components/simulator";

import "../bem-vindo/landing.css";
import "./simulador.css";

export const metadata: Metadata = {
  title: "Simulador de metas · NorthFinance",
  description: "Veja quanto você junta guardando um valor todo mês.",
};

export default function Page() {
  return (
    <>
      <SiteThemeScript />
      <Simulator />
    </>
  );
}
