// Moldura de todas as telas de dentro do app: brilho da marca no topo e barra embaixo
import { Suspense } from "react";

import { BottomNav } from "@/components/bottom-nav";
import { BlackFridayTheme } from "@/components/brand";
import { TermsGate } from "@/components/terms-gate";
import { UndoSlot } from "@/components/undo-slot";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="nf-glow relative isolate">
      {/* No iPhone (iOS 26) a faixa do relógio fica desfocada: o conteúdo começa um pouco abaixo dela.
          Em aparelhos sem essa área (Android, computador), o espaço continua 1.25rem. */}
      <main className="mx-auto max-w-[520px] px-4 pt-[max(1.25rem,calc(env(safe-area-inset-top)+1rem))] pb-32 md:max-w-[960px]">{children}</main>
      {/* A barra lê o endereço da página (para saber a aba ativa), então fica num <Suspense> */}
      <BlackFridayTheme />
      <Suspense>
        <BottomNav />
      </Suspense>
      {/* Pede o aceite dos Termos atualizados (uma vez por versão) */}
      <Suspense>
        <TermsGate />
      </Suspense>
      {/* "Desfazer" logo depois de apagar um lançamento */}
      <Suspense>
        <UndoSlot />
      </Suspense>
    </div>
  );
}
