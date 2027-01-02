"use client";
// Importar extrato em 3 passos: escolher o arquivo, conferir os lançamentos e pronto.
// O arquivo é lido aqui no aparelho; para o servidor vão só as linhas, e só as que a pessoa confirmar.
// A barra com o botão Importar vai direto no <body> (a animação de entrada da página quebraria o position: fixed).
import { Check, ChevronDown, Lock, Upload } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { createPortal } from "react-dom";

import { prepareImport, saveImport, type ImportSuggestion } from "@/app/actions";
import { categoryColor, categoryName } from "@/lib/categories";
import { toBRL } from "@/lib/money";
import { decodeFile, MAX_IMPORT_BYTES, parseStatement, type ImportRow } from "@/lib/statement-import";

type Review = { file: string; rows: ImportRow[]; suggestions: ImportSuggestion[]; checked: boolean[]; categories: string[] };
type Done = { saved: number; skipped: number; expense: number; income: number; first: string; last: string; others: number };

const dayMonth = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

export function ImportStatement({ expenseCategories, incomeCategories }: { expenseCategories: string[]; incomeCategories: string[] }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [done, setDone] = useState<Done | null>(null);

  async function choose(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (file.size > MAX_IMPORT_BYTES) return setError("Arquivo grande demais (máximo 1 MB). Baixe um período menor, como um mês.");
    setBusy(true);
    try {
      const parsed = parseStatement(decodeFile(await file.arrayBuffer()));
      if ("error" in parsed) return setError(parsed.error);
      const res = await prepareImport(parsed.rows);
      if (!res.suggestions) return setError(res.error ?? "Não consegui ler esse arquivo.");
      setReview({
        file: file.name,
        rows: parsed.rows,
        suggestions: res.suggestions,
        checked: res.suggestions.map((s) => !s.duplicate && !s.transfer),
        categories: res.suggestions.map((s) => s.category),
      });
      scrollTo({ top: 0 });
    } catch {
      setError("Não consegui ler esse arquivo. Confira se é o OFX ou o CSV do banco.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function save() {
    if (!review) return;
    const picked = review.rows.map((r, i) => ({ r, c: review.categories[i] })).filter((_, i) => review.checked[i]);
    if (picked.length === 0) return;
    setBusy(true);
    setError(null);
    const res = await saveImport(picked.map((p) => p.r), picked.map((p) => p.c));
    setBusy(false);
    if (!res.saved) return setError(res.error ?? "Não consegui salvar. Tente de novo.");
    const dates = picked.map((p) => p.r.date).sort();
    setDone({
      saved: res.saved,
      skipped: review.rows.length - picked.length,
      expense: picked.filter((p) => p.r.kind === "expense").reduce((s, p) => s + p.r.amountCents, 0),
      income: picked.filter((p) => p.r.kind === "income").reduce((s, p) => s + p.r.amountCents, 0),
      first: dates[0],
      last: dates[dates.length - 1],
      others: picked.filter((p) => categoryName(p.c) === "Outros").length,
    });
    setReview(null);
    scrollTo({ top: 0 });
  }

  // --- 3. Pronto ---
  if (done) {
    return (
      <div className="nf-fade-in space-y-5 text-center">
        <span className="mx-auto mt-6 flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-[#1e4fd6] to-[#22c55e] text-white shadow-[0_20px_40px_-16px_#1e4fd6]">
          <Check size={48} strokeWidth={3} />
        </span>
        <h1 className="text-3xl font-extrabold tracking-tight">{done.saved} {done.saved === 1 ? "lançamento importado" : "lançamentos importados"}</h1>
        <p className="text-muted">
          De {dayMonth(done.first)} a {dayMonth(done.last)}.
          {done.skipped > 0 && ` ${done.skipped} ${done.skipped === 1 ? "ficou" : "ficaram"} de fora (já estava${done.skipped === 1 ? "" : "m"} no app, era${done.skipped === 1 ? "" : "m"} fatura ou você desmarcou).`}
        </p>
        <div className="grid grid-cols-2 gap-2.5 text-left">
          <div className="rounded-3xl bg-card p-4"><p className="text-sm text-muted">Gastos</p><p className="text-xl font-bold text-expense">{toBRL(done.expense)}</p></div>
          <div className="rounded-3xl bg-card p-4"><p className="text-sm text-muted">Ganhos</p><p className="text-xl font-bold text-income">{toBRL(done.income)}</p></div>
        </div>
        {done.others > 0 && (
          <div className="rounded-3xl bg-card p-4 text-left">
            <p className="font-bold">{done.others} {done.others === 1 ? "ficou" : "ficaram"} em &quot;Outros&quot;</p>
            <p className="text-sm text-muted">Dá para trocar a categoria no Extrato. Da próxima vez o app já lembra.</p>
          </div>
        )}
        <div className="grid gap-2.5">
          <Link href="/extrato" className="rounded-2xl bg-primary py-3.5 font-bold text-white">Ver no Extrato</Link>
          <button type="button" onClick={() => setDone(null)} className="rounded-2xl border border-line py-3.5 font-bold">Importar outro arquivo</button>
        </div>
      </div>
    );
  }

  // --- 2. Conferir ---
  if (review) {
    const count = review.checked.filter(Boolean).length;
    const dup = review.suggestions.filter((s) => s.duplicate).length;
    const transfers = review.suggestions.filter((s) => s.transfer && !s.duplicate).length;
    const fresh = review.suggestions.length - dup - transfers;
    const all = count === review.rows.length;
    const setChecked = (i: number, v: boolean) => setReview({ ...review, checked: review.checked.map((c, j) => (j === i ? v : c)) });
    const setCategory = (i: number, v: string) => setReview({ ...review, categories: review.categories.map((c, j) => (j === i ? v : c)) });
    return (
      <div className="space-y-4 pb-48">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Conferir lançamentos</h1>
          <p className="text-sm text-muted">{review.file} · {review.rows.length} lançamentos</p>
        </div>
        <div className="flex flex-wrap gap-1.5 text-[13px] font-bold">
          <span className="rounded-full bg-primary/10 px-3 py-1.5 text-primary">{fresh} {fresh === 1 ? "novo" : "novos"}</span>
          {dup > 0 && <span className="rounded-full bg-card px-3 py-1.5 text-muted">{dup} já {dup === 1 ? "anotado" : "anotados"}</span>}
          {transfers > 0 && <span className="rounded-full bg-[#d97706]/12 px-3 py-1.5 text-[#b45309]">{transfers} fatura ou transferência</span>}
        </div>
        <div className="flex items-center justify-between text-sm">
          <label className="flex items-center gap-2 font-bold">
            <input type="checkbox" checked={all} onChange={(e) => setReview({ ...review, checked: review.rows.map(() => e.target.checked) })} className="h-5 w-5 accent-primary" />
            Marcar todos
          </label>
          <span className="text-xs text-muted">Toque na categoria para trocar</span>
        </div>
        <ul className="divide-y divide-line">
          {review.rows.map((r, i) => {
            const s = review.suggestions[i];
            const tag = s.duplicate === "same" ? "já anotado" : s.duplicate === "maybe" ? "parece repetido" : s.transfer ? "fatura/transferência" : null;
            const options = r.kind === "expense" ? expenseCategories : incomeCategories;
            const color = categoryColor(review.categories[i]);
            return (
              <li key={i} className={`flex items-center gap-3 py-2.5 transition-opacity ${review.checked[i] ? "" : "opacity-50"}`}>
                <input type="checkbox" checked={review.checked[i]} onChange={(e) => setChecked(i, e.target.checked)} aria-label={`Importar ${r.description}`} className="h-5 w-5 flex-none accent-primary" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">
                    {r.description}
                    {tag && <span className="ml-1.5 rounded-md bg-card px-1.5 py-0.5 text-[10.5px] font-extrabold text-muted">{tag}</span>}
                  </p>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-muted">
                    {dayMonth(r.date)}
                    <label className="relative inline-flex items-center rounded-full py-0.5 pr-5 pl-2 font-bold" style={{ background: `${color}22`, color }}>
                      {categoryName(review.categories[i])}
                      <ChevronDown size={12} className="absolute right-1.5" />
                      <select value={review.categories[i]} onChange={(e) => setCategory(i, e.target.value)} aria-label="Categoria" className="absolute inset-0 cursor-pointer opacity-0">
                        {options.map((o) => <option key={o} value={o}>{categoryName(o)}</option>)}
                      </select>
                    </label>
                  </div>
                </div>
                <span className={`text-sm font-bold whitespace-nowrap tabular-nums ${r.kind === "income" ? "text-income" : ""}`}>
                  {r.kind === "expense" ? "- " : ""}{toBRL(r.amountCents)}
                </span>
              </li>
            );
          })}
        </ul>
        {createPortal(
        <div className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+4.8rem)] z-40 border-t border-line bg-[var(--bg)] px-4 pt-3 pb-2 shadow-[0_-12px_24px_-12px_rgb(0_0_0/0.12)] md:bottom-[5.6rem] md:border-t-0 md:bg-transparent md:shadow-none">
          <div className="mx-auto max-w-[520px] space-y-2 md:rounded-3xl md:border md:border-line md:bg-[var(--bg)] md:p-3 md:shadow-xl">
            {error && <p className="text-center text-sm text-expense">{error}</p>}
            <p className="text-center text-xs text-muted">Confira antes: cada banco escreve as descrições de um jeito.</p>
            <button type="button" disabled={busy || count === 0} onClick={save} className="w-full rounded-2xl bg-primary py-3.5 font-bold text-white disabled:opacity-50">
              {busy ? "Importando…" : count === 0 ? "Marque algum lançamento" : `Importar ${count} ${count === 1 ? "lançamento" : "lançamentos"}`}
            </button>
            <button type="button" onClick={() => setReview(null)} className="w-full py-1.5 text-sm font-semibold text-muted">Escolher outro arquivo</button>
          </div>
        </div>,
        document.body,
        )}
      </div>
    );
  }

  // --- 1. Escolher o arquivo ---
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">Importar extrato</h1>
        <p className="mt-1 text-muted">Traga de uma vez os lançamentos que já estão no app do seu banco.</p>
      </div>
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        className="w-full rounded-3xl border-2 border-dashed border-primary/35 bg-primary/5 px-5 py-8 text-center disabled:opacity-60"
      >
        <span className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#1e4fd6] to-[#22c55e] text-white">
          <Upload size={26} />
        </span>
        <span className="block text-lg font-extrabold">{busy ? "Lendo o arquivo…" : "Escolher arquivo"}</span>
        <span className="mt-1 block text-sm text-muted">OFX (quase todos os bancos) ou CSV do Nubank</span>
      </button>
      <input ref={input} type="file" accept=".ofx,.csv,.txt,application/x-ofx,text/csv" className="hidden" onChange={(e) => choose(e.target.files?.[0])} />
      {error && <p className="rounded-2xl bg-expense/10 p-3 text-sm text-expense">{error}</p>}
      <div className="rounded-3xl bg-card p-4">
        <p className="mb-1 font-bold">Como baixar o extrato</p>
        {["No app do banco, abra o extrato ou a fatura do cartão", "Procure por \"Exportar\" ou \"Baixar\" e escolha OFX (ou CSV, no Nubank)", "Volte aqui e escolha o arquivo"].map((t, i) => (
          <p key={t} className="flex items-start gap-3 py-1.5 text-sm">
            <b className="flex h-6 w-6 flex-none items-center justify-center rounded-full bg-primary/10 text-xs text-primary">{i + 1}</b>
            {t}
          </p>
        ))}
      </div>
      <p className="flex items-start gap-3 text-sm text-muted">
        <Lock size={18} className="mt-0.5 flex-none text-income" />
        O arquivo não fica guardado. O app só lê e salva os lançamentos que você confirmar. Nada vai para a IA.
      </p>
    </div>
  );
}
