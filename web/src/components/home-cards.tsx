"use client";
// Cartões do Início que a pessoa pode fechar no X (o fechado não volta nem pisca: ver new-year.tsx)
import { Check, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { closeCard } from "@/components/new-year";

function CloseButton({ id, onHide }: { id: string; onHide: () => void }) {
  return (
    <button type="button" onClick={() => closeCard(id, onHide)} aria-label="Fechar" className="absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-xl text-muted hover:bg-bg">
      <X size={18} />
    </button>
  );
}

/**
 * Efeito Zeigarnik: "Comece em 3 passos". Cada passo fica marcado quando a pessoa faz,
 * e o cartão some sozinho quando os três estão feitos (o app descobre pelo que já existe).
 */
export function FirstSteps({ steps }: { steps: { expense: boolean; limit: boolean; meta: boolean } }) {
  const [hidden, setHidden] = useState(false);
  const id = "passos";
  const list = [
    { done: steps.expense, label: "Anotar o primeiro gasto", href: "/anotar" },
    { done: steps.limit, label: "Definir um limite para o mês", href: "/#limite" },
    { done: steps.meta, label: "Criar uma meta", href: "/metas" },
  ];
  const count = list.filter((s) => s.done).length;
  if (hidden || count === list.length) return null;
  return (
    <section className="relative rounded-3xl border border-line bg-card p-5" data-ny={id}>
      <style>{`html[data-ny-closed~="${id}"] [data-ny="${id}"]{display:none!important}`}</style>
      <CloseButton id={id} onHide={() => setHidden(true)} />
      <p className="text-[11px] font-bold tracking-[0.18em] text-muted uppercase">Comece em 3 passos</p>
      <p className="mt-1 pr-8 text-xl font-extrabold tracking-tight">{count === 0 ? "Vamos montar o seu mês" : `${count} de 3 feitos. Falta pouco.`}</p>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={count} aria-valuemin={0} aria-valuemax={3} aria-label="Passos feitos">
        <span className="block h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${(count / 3) * 100}%` }} />
      </div>
      <ol className="mt-3 space-y-1">
        {list.map((s) => (
          <li key={s.label}>
            {s.done ? (
              <p className="flex items-center gap-3 py-2 text-muted line-through decoration-1">
                <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-primary text-white"><Check size={16} strokeWidth={3} /></span>
                {s.label}
              </p>
            ) : (
              <Link href={s.href} className="flex items-center gap-3 rounded-xl py-2 font-semibold">
                <span className="h-7 w-7 flex-none rounded-full border-2 border-line" aria-hidden />
                <span className="flex-1">{s.label}</span>
                <span className="text-sm text-primary">Fazer</span>
              </Link>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

export type MonthRecapData = { id: string; monthWord: string; left: string; positive: boolean; top: string; saved: string };

/** Pico-fim do mês: nos primeiros dias, o mês que passou em 3 números. */
export function MonthRecap({ data }: { data: MonthRecapData }) {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;
  const items = [
    { label: "Sobrou", value: data.left, tone: data.positive ? "text-income" : "text-expense" },
    { label: "Maior gasto", value: data.top, tone: "" },
    { label: "Para as metas", value: data.saved, tone: "" },
  ];
  return (
    <section className="relative rounded-3xl border border-line p-5" data-ny={data.id}>
      <style>{`html[data-ny-closed~="${data.id}"] [data-ny="${data.id}"]{display:none!important}`}</style>
      <CloseButton id={data.id} onHide={() => setHidden(true)} />
      <p className="text-[11px] font-bold tracking-[0.18em] text-muted uppercase">Fechamento</p>
      <p className="mt-1 pr-8 text-xl font-extrabold tracking-tight">Seu {data.monthWord} em 3 números</p>
      <dl className="mt-3 divide-y divide-line">
        {items.map((i) => (
          <div key={i.label} className="flex items-baseline justify-between gap-3 py-2.5">
            <dt className="text-muted">{i.label}</dt>
            <dd className={`text-right text-lg font-bold tabular-nums ${i.tone}`}>{i.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
