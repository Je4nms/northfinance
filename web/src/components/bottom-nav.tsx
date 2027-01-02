"use client";
// Barra de navegação fixa embaixo, como num app. No computador ela "flutua" no meio.
// A aba ativa tem um fundo verde que desliza de uma aba para a outra (com um leve balanço).
import { PiggyBank } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const TABS = [
  { href: "/", label: "Início", icon: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" },
  { href: "/anotar", label: "Anotar", icon: "M12 5v14M5 12h14" },
  { href: "/extrato", label: "Extrato", icon: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6" },
  { href: "/metas", label: "Metas", icon: null },
  { href: "/menu", label: "Menu", icon: "M4 6h16M4 12h16M4 18h16" },
];

export function BottomNav() {
  const pathname = usePathname();
  const index = TABS.findIndex((tab) => (tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href)));
  // Ao abrir o app o fundo já aparece no lugar; só desliza nas trocas de aba depois disso
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-bg/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:inset-x-auto md:bottom-3 md:left-1/2 md:w-[520px] md:-translate-x-1/2 md:rounded-2xl md:border">
      <ul className="relative flex justify-around px-2 py-1.5">
        {index >= 0 && (
          <li
            aria-hidden
            className={`pointer-events-none absolute inset-y-1.5 left-2 w-[calc((100%-1rem)/5)] px-1 ${
              ready ? "transition-transform duration-[420ms] ease-[cubic-bezier(.34,1.32,.64,1)] motion-reduce:transition-none" : ""
            }`}
            style={{ transform: `translateX(${index * 100}%)` }}
          >
            <span className="block h-full rounded-xl bg-primary" />
          </li>
        )}
        {TABS.map((tab, i) => {
          const active = i === index;
          return (
            <li key={tab.href} className="relative flex-1">
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                data-tour={tab.href === "/" ? "inicio" : tab.href.slice(1)}
                className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[0.8rem] font-semibold transition-[color,transform] duration-200 active:scale-[0.96] ${
                  active ? "text-white" : "text-muted"
                }`}
              >
                <span className="flex h-8 w-12 items-center justify-center">
                  {tab.icon ? (
                    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                      <path d={tab.icon} />
                    </svg>
                  ) : (
                    <PiggyBank size={20} strokeWidth={2} />
                  )}
                </span>
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
