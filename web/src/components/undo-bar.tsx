"use client";
// Barra "Lançamento apagado · Desfazer": aparece por 5 segundos logo acima da barra de baixo.
// Fica no <body> (portal) para não ser afetada pela animação de entrada das telas.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import { dismissUndo, undoDelete } from "@/app/actions";

export function UndoBar({ label }: { label: string }) {
  const [open, setOpen] = useState(true);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    const timer = setTimeout(() => {
      setOpen(false);
      void dismissUndo();
    }, 5000);
    return () => { cancelAnimationFrame(id); clearTimeout(timer); };
  }, []);
  if (!mounted || !open) return null;
  return createPortal(
    <div role="status" className="nf-undo fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+5.4rem)] z-[55] mx-auto flex max-w-[496px] items-center gap-3 rounded-2xl px-4 py-3 shadow-lg md:bottom-[6.2rem]">
      <span className="flex-1 font-semibold">{label}</span>
      <form action={undoDelete} onSubmit={() => setOpen(false)}>
        <button className="rounded-xl px-3 py-1.5 font-bold">Desfazer</button>
      </form>
      <i className="nf-undo-timer" aria-hidden="true" />
    </div>,
    document.body,
  );
}
