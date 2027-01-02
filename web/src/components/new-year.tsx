"use client";
// Janeiro no Início: "Seu novo norte" (a agulha gira até o norte, como no fim da apresentação)
// e a retrospectiva do ano que passou. Quem fecha no X não vê de novo: o script do <head>
// marca html[data-ny-closed] antes de desenhar, então o cartão nem pisca.
import { X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { categoryName } from "@/lib/categories";
import { MONTH_NAMES } from "@/lib/new-year";

const KEY = "nf-ano";

export function closeCard(id: string, hide: () => void) {
  try {
    const list = (localStorage.getItem(KEY) || "").split(" ").filter(Boolean);
    if (!list.includes(id)) list.push(id);
    localStorage.setItem(KEY, list.join(" "));
    document.documentElement.dataset.nyClosed = list.join(" ");
  } catch {}
  hide();
}

/** Bússola pequena: a agulha sai de lado e para no norte. */
function MiniCompass() {
  return (
    <svg viewBox="0 0 64 64" className="h-16 w-16 flex-none" aria-hidden="true">
      <defs>
        <linearGradient id="ny-ring" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity=".9" />
          <stop offset=".5" stopColor="#9aa3b2" />
          <stop offset="1" stopColor="#5b6473" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="29" fill="url(#ny-ring)" />
      <circle cx="32" cy="32" r="25.5" className="fill-bg" />
      {Array.from({ length: 24 }, (_, i) => (
        <line key={i} x1="32" y1="9" x2="32" y2={i % 6 === 0 ? 13.5 : 11.5} transform={`rotate(${i * 15} 32 32)`} className="stroke-muted" strokeWidth={i % 6 === 0 ? 1.6 : 0.8} strokeLinecap="round" opacity={i % 6 === 0 ? 0.9 : 0.5} />
      ))}
      <text x="32" y="20.5" textAnchor="middle" fontSize="6.5" fontWeight="800" fill="#22c55e">N</text>
      <g className="ny-needle">
        <path d="M32 23 L35 32 L29 32 Z" fill="#22c55e" />
        <path d="M32 46 L35 32 L29 32 Z" fill="#1e4fd6" />
      </g>
      <circle cx="32" cy="32" r="2.6" className="fill-fg" />
    </svg>
  );
}

export function NewYearCard({ year }: { year: number }) {
  const [hidden, setHidden] = useState(false);
  const id = `norte-${year}`;
  if (hidden) return null;
  return (
    <section className="ny-card relative overflow-hidden rounded-3xl border border-line bg-card p-5" data-ny={id}>
      <style>{`html[data-ny-closed~="${id}"] [data-ny="${id}"]{display:none!important}`}</style>
      <button type="button" onClick={() => closeCard(id, () => setHidden(true))} aria-label="Fechar" className="absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-xl text-muted hover:bg-bg">
        <X size={18} />
      </button>
      <div className="flex items-center gap-4 pr-8">
        <MiniCompass />
        <div>
          <p className="text-[11px] font-bold tracking-[0.18em] text-muted uppercase">{year} · Seu novo norte</p>
          <p className="mt-1 text-xl leading-snug font-extrabold tracking-tight">Ano novo, nova direção.</p>
        </div>
      </div>
      <p className="mt-3 text-sm text-muted">Comece sabendo para onde vai cada real. Um limite para janeiro e uma meta para o ano já dão o rumo.</p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Link href="/#limite" className="rounded-2xl bg-primary px-3 py-3 text-center text-sm font-bold text-white">Definir limite de janeiro</Link>
        <Link href={`/metas?nova=${year}`} className="rounded-2xl border border-line bg-bg px-3 py-3 text-center text-sm font-bold">Criar meta para {year}</Link>
      </div>
    </section>
  );
}

export type RetroData = { year: number; entries: number; saved: string; topCategory: string | null; bestMonth: number | null };

export function RetroCard({ data }: { data: RetroData }) {
  const [hidden, setHidden] = useState(false);
  const id = `retro-${data.year}`;
  if (hidden) return null;
  const items = [
    { label: "Guardado nas metas", value: data.saved },
    { label: "Lançamentos anotados", value: data.entries.toLocaleString("pt-BR") },
    { label: "Onde mais gastou", value: data.topCategory ? categoryName(data.topCategory) : "Sem gastos" },
    { label: "Mês mais econômico", value: data.bestMonth === null ? "Poucos dados" : MONTH_NAMES[data.bestMonth][0].toUpperCase() + MONTH_NAMES[data.bestMonth].slice(1) },
  ];
  return (
    <section className="relative rounded-3xl border border-line p-5" data-ny={id}>
      <style>{`html[data-ny-closed~="${id}"] [data-ny="${id}"]{display:none!important}`}</style>
      <button type="button" onClick={() => closeCard(id, () => setHidden(true))} aria-label="Fechar" className="absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-xl text-muted hover:bg-card">
        <X size={18} />
      </button>
      <p className="text-[11px] font-bold tracking-[0.18em] text-muted uppercase">Retrospectiva</p>
      <p className="mt-1 text-xl font-extrabold tracking-tight">Seu {data.year} em números</p>
      <dl className="mt-4 grid grid-cols-2 gap-2">
        {items.map((it) => (
          <div key={it.label} className="rounded-2xl bg-card p-3.5">
            <dt className="text-xs text-muted">{it.label}</dt>
            <dd className="mt-1 truncate text-lg font-extrabold tracking-tight tabular-nums">{it.value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-sm text-muted">Em {data.year + 1}, a direção é sua.</p>
    </section>
  );
}
