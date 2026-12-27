"use client";
// Tema claro/escuro das páginas abertas (/bem-vindo e /simulador), escolhido pela pessoa.
// A escolha fica guardada no aparelho; sem escolha, segue o modo do celular/computador.
// O tema vai no atributo data-site-theme do <html>, então o CSS e o 3D leem dali.
import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";

const KEY = "nf-site-theme";

/** Roda antes da página aparecer, para não piscar claro quando a escolha é escuro. */
export function SiteThemeScript() {
  const code = `try{var t=localStorage.getItem("${KEY}");if(t!=="dark"&&t!=="light")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.siteTheme=t}catch(e){}`;
  return <script dangerouslySetInnerHTML={{ __html: code }} />;
}

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-site-theme"] });
  return () => observer.disconnect();
}
const read = () => document.documentElement.dataset.siteTheme === "dark";

/** true quando o tema escuro está ligado (atualiza sozinho quando a pessoa troca). */
export function useSiteDark() {
  return useSyncExternalStore(subscribe, read, () => false);
}

export function SiteThemeToggle({ className }: { className?: string }) {
  const dark = useSiteDark();
  function toggle() {
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.siteTheme = next;
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // Sem armazenamento (aba anônima de alguns navegadores): troca só nesta visita
    }
  }
  return (
    <button type="button" onClick={toggle} className={className} aria-label={dark ? "Usar tema claro" : "Usar tema escuro"} title={dark ? "Tema claro" : "Tema escuro"}>
      {dark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}
