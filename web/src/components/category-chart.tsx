"use client";
// "Para onde foi o dinheiro": uma barra por categoria (as 6 maiores), com o contorno tracejado
// do mesmo período do mês anterior atrás e a etiqueta de quanto subiu ou caiu.
// Tocar numa barra mostra o detalhe e o atalho para os lançamentos dela no Extrato.
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { CategoryIcon } from "@/components/category-icon";
import { haptic } from "@/lib/haptic";
import { toBRL } from "@/lib/money";

export type ChartCategory = {
  category: string;
  name: string;
  color: string;
  totalCents: number;
  previousCents: number;
  count: number;
};

const MAX_BARS = 6;
const BAR_AREA = 132; // altura máxima das barras, em px

export function CategoryChart({ items, totalCents, monthWord, previousWord, partial, hidden, extratoBase }: {
  items: ChartCategory[];
  totalCents: number;
  monthWord: string; // "dezembro"
  previousWord: string; // "novembro"
  partial: boolean; // mês atual: compara até o mesmo dia
  hidden: boolean; // olho fechado: esconde os valores em dinheiro
  extratoBase: string; // endereço do Extrato já filtrado; o nome da categoria vai no fim
}) {
  const extratoHref = (category: string) => extratoBase + encodeURIComponent(category);
  const [selected, setSelected] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const fmt = (cents: number) => (hidden ? "R$ •••" : toBRL(cents));
  const bars = items.slice(0, MAX_BARS);
  const hasPrevious = items.some((c) => c.previousCents > 0);
  const max = Math.max(...bars.flatMap((c) => [c.totalCents, c.previousCents]), 1);
  const picked = bars.find((c) => c.category === selected) ?? null;

  const change = (c: ChartCategory) => {
    if (!hasPrevious) return null;
    if (c.previousCents === 0) return { text: "novo", tone: "text-muted bg-line/60", words: `não teve em ${previousWord}` };
    const pct = Math.round(((c.totalCents - c.previousCents) / c.previousCents) * 100);
    if (pct === 0) return { text: "igual", tone: "text-muted", words: `igual a ${previousWord}` };
    return pct > 0
      ? { text: `+${pct}%`, tone: "text-expense bg-expense/12", words: `${pct}% a mais que em ${previousWord}` }
      : { text: `${pct}%`, tone: "text-income bg-income/12", words: `${-pct}% a menos que em ${previousWord}` };
  };

  return (
    <section data-tour="categorias">
      <h2 className="font-bold">Para onde foi o dinheiro</h2>
      <p className="text-sm text-muted">
        {hasPrevious ? `${partial ? `${cap(monthWord)} até hoje` : cap(monthWord)}, comparado com ${previousWord}` : cap(monthWord)}
      </p>

      <div className="mt-2.5 rounded-3xl bg-card px-3 pt-4 pb-3.5">
        {/* Barras */}
        <div className="flex items-end gap-2" style={{ height: BAR_AREA + 26 }}>
          {bars.map((c) => {
            const ch = change(c);
            const dim = picked && picked.category !== c.category;
            return (
              <button
                key={c.category}
                type="button"
                onClick={() => { haptic(); setSelected(selected === c.category ? null : c.category); }}
                aria-pressed={selected === c.category}
                aria-label={`${c.name}: ${fmt(c.totalCents)}${ch ? `, ${ch.words}` : ""}`}
                className={`flex h-full flex-1 flex-col items-center justify-end transition-opacity ${dim ? "opacity-35" : ""}`}
              >
                {ch && <span className={`mb-1 rounded-full px-1.5 py-0.5 text-[10.5px] font-extrabold whitespace-nowrap ${ch.tone}`}>{ch.text}</span>}
                <span className="relative flex w-full justify-center" style={{ height: Math.max(c.totalCents, c.previousCents) / max * BAR_AREA }}>
                  {c.previousCents > 0 && (
                    <span className="absolute bottom-0 w-4/5 rounded-t-[10px] rounded-b-sm border-[1.5px] border-dashed border-muted/50"
                      style={{ height: (c.previousCents / max) * BAR_AREA }} />
                  )}
                  <span
                    className="absolute bottom-0 w-4/5 rounded-t-[10px] rounded-b-sm transition-[height] duration-500"
                    style={{
                      height: Math.max(4, (c.totalCents / max) * BAR_AREA),
                      background: c.color,
                      boxShadow: selected === c.category ? `0 0 0 3px var(--card), 0 0 0 5px ${c.color}` : undefined,
                    }}
                  />
                </span>
              </button>
            );
          })}
        </div>

        {/* Ícone, valor e nome embaixo de cada barra */}
        <div className="mt-2.5 flex gap-2">
          {bars.map((c) => (
            <div key={c.category} className="flex min-w-0 flex-1 flex-col items-center gap-1 text-center">
              <CategoryIcon category={c.category} size={30} />
              <b className="text-[11px] whitespace-nowrap tabular-nums">{hidden ? "•••" : compactBRL(c.totalCents)}</b>
              <span className="line-clamp-2 text-[10.5px] leading-tight text-muted">{c.name}</span>
            </div>
          ))}
        </div>

        {hasPrevious && (
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 px-1 text-[11.5px] text-muted">
            <span className="flex items-center gap-1.5"><i className="h-2.5 w-3 rounded-[3px] bg-gradient-to-r from-[#1e4fd6] to-[#22c55e]" />{cap(monthWord)}</span>
            <span className="flex items-center gap-1.5"><i className="h-2.5 w-3 rounded-[3px] border-[1.5px] border-dashed border-muted" />{cap(previousWord)}{partial ? " (mesmo período)" : ""}</span>
          </div>
        )}

        {/* Detalhe da categoria tocada */}
        {picked && (
          <div className="nf-fade-in mt-3 space-y-2">
            <div className="flex items-center gap-3 rounded-2xl bg-bg px-3.5 py-3">
              <CategoryIcon category={picked.category} size={38} />
              <p className="min-w-0 text-sm leading-snug">
                <b>{picked.name}: {fmt(picked.totalCents)}</b>
                <br />
                <span className="text-muted">
                  {detailLine(picked, previousWord, hidden)} · {picked.count} {picked.count === 1 ? "lançamento" : "lançamentos"}
                </span>
              </p>
            </div>
            <Link href={extratoHref(picked.category)} className="flex items-center justify-center gap-1 text-sm font-bold text-primary">
              Ver lançamentos de {picked.name} <ChevronRight size={16} />
            </Link>
          </div>
        )}

        {!picked && (
          <button type="button" onClick={() => setShowAll(!showAll)} className="mt-3 w-full text-center text-sm font-bold text-primary">
            {showAll ? "Esconder lista" : items.length > MAX_BARS ? `Ver todas as ${items.length} categorias` : "Ver em lista"}
          </button>
        )}
        {!picked && showAll && (
          <ul className="nf-fade-in mt-2 divide-y divide-line">
            {items.map((c) => (
              <li key={c.category}>
                <Link href={extratoHref(c.category)} className="flex items-center gap-3 py-2">
                  <CategoryIcon category={c.category} size={32} />
                  <span className="min-w-0 flex-1 truncate">{c.name}</span>
                  <span className="text-sm text-muted">{Math.round((c.totalCents / totalCents) * 100)}%</span>
                  <span className="min-w-20 text-right font-semibold tabular-nums">{fmt(c.totalCents)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "R$ 1.250" vira "R$ 1,2 mil" para caber embaixo da barra. */
function compactBRL(cents: number): string {
  const reais = cents / 100;
  if (reais >= 10_000) return `R$ ${Math.round(reais / 1000)} mil`;
  if (reais >= 1_000) return `R$ ${(reais / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`;
  return `R$ ${Math.round(reais).toLocaleString("pt-BR")}`;
}

function detailLine(c: ChartCategory, previousWord: string, hidden: boolean): string {
  if (c.previousCents === 0) return `Não teve em ${previousWord}`;
  const diff = c.totalCents - c.previousCents;
  if (diff === 0) return `Igual a ${previousWord}`;
  const pct = Math.round((Math.abs(diff) / c.previousCents) * 100);
  const amount = hidden ? `${pct}%` : toBRL(Math.abs(diff));
  return `${amount} a ${diff > 0 ? "mais" : "menos"} que em ${previousWord}`;
}
