"use client";
// Meta concluída: um momento próprio (regra do pico-fim). A agulha da bússola gira e para no norte.
// Sem confete e sem exagero: uma animação só, curta, e o botão para seguir.
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

export function GoalReached({ name, detail, onClose, onNew }: { name: string; detail: string; onClose: () => void; onNew: () => void }) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    button.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  return createPortal(
    <div role="dialog" aria-modal="true" aria-labelledby="meta-ok" className="nf-reached fixed inset-0 z-[95] flex items-end justify-center bg-black/45 p-3 sm:items-center">
      <div className="nf-reached-card w-full max-w-[420px] rounded-3xl bg-bg p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-center shadow-2xl ring-1 ring-line">
        <svg viewBox="0 0 120 120" className="mx-auto h-32 w-32" aria-hidden="true">
          <circle cx="60" cy="60" r="54" fill="none" stroke="var(--border)" strokeWidth="3" />
          <circle cx="60" cy="60" r="54" fill="none" stroke="var(--primary)" strokeWidth="3" strokeLinecap="round"
            strokeDasharray="339.3" className="nf-reached-ring" transform="rotate(-90 60 60)" />
          <text x="60" y="22" textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--primary)">N</text>
          <g className="nf-reached-needle">
            <path d="M60 24 L67 60 L60 56 L53 60 Z" fill="var(--primary)" />
            <path d="M60 96 L67 60 L60 64 L53 60 Z" fill="var(--muted)" opacity=".45" />
          </g>
          <circle cx="60" cy="60" r="4" fill="var(--bg)" stroke="var(--fg)" strokeWidth="2" />
        </svg>
        <p className="mt-3 text-[11px] font-bold tracking-[0.18em] text-muted uppercase">Meta concluída</p>
        <h2 id="meta-ok" className="mt-1 text-2xl font-extrabold tracking-tight">{name}</h2>
        <p className="mt-1 text-muted">{detail}. Você chegou lá.</p>
        <div className="mt-5 grid gap-2">
          <button ref={button} type="button" onClick={onClose} className="rounded-2xl bg-primary py-3.5 font-bold text-white">Continuar</button>
          <button type="button" onClick={onNew} className="py-2.5 font-semibold text-muted">Criar a próxima meta</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
