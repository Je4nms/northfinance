"use client";
// Formulário de lançamento: o mesmo para Anotar (novo) e Editar (já existente)
import { ArrowDown, ArrowUp, CalendarClock, CalendarDays, Check, ChevronDown, Info, LayoutGrid, Repeat, SlidersHorizontal, Trash2, type LucideIcon } from "lucide-react";
import { useActionState, useEffect, useRef, useState } from "react";

import { addBill, addTransaction, deleteBill, deleteInstallmentPurchase, deleteRecurring, rememberCategory, updateTransaction, type FormState, type PhraseFill } from "@/app/actions";
import { CategoryIcon } from "@/components/category-icon";
import { MoneyInput } from "@/components/money-input";
import { PushHint } from "@/components/notifications";
import { QuickEntry } from "@/components/quick-entry";
import { CategoryPicker } from "@/components/category-picker";
import { categoryName, EXPENSE_CATEGORIES, INCOME_CATEGORIES, OTHERS, type CustomCategory } from "@/lib/categories";
import { haptic } from "@/lib/haptic";
import { installmentAmounts, MAX_INSTALLMENTS, MIN_INSTALLMENTS } from "@/lib/installments";
import { parseBRL, toBRL } from "@/lib/money";
import { keepOnError } from "@/lib/keep-form";

type Initial = { kind: "expense" | "income"; amount: string; category: string; description: string; date: string };
type Kind = "expense" | "income" | "bill";
export type BillItem = { id: number; name: string; amountCents: number; category: string; dueDay: number };
export type InstallmentItem = { group: string; name: string; category: string; total: number; paid: number; remainingCents: number };
export type RecurringItem = { id: number; kind: "expense" | "income"; name: string; amountCents: number; category: string; dayOfMonth: number };

// Cada opção do Anotar: ícone e cor (só no ícone e na linha do valor), a frase que explica,
// o exemplo do campo e o texto do botão. Assim a pessoa entende só de bater o olho.
const KINDS: { value: Kind; label: string; icon: LucideIcon; color: string; hint: string; example: string; button: string }[] = [
  { value: "expense", label: "Gasto", icon: ArrowDown, color: "var(--expense)", hint: "Dinheiro que já saiu da sua conta.", example: "Ex.: feira do mês", button: "Salvar gasto" },
  { value: "income", label: "Ganho", icon: ArrowUp, color: "var(--income)", hint: "Dinheiro que entrou: salário, Pix, uma venda.", example: "Ex.: salário de novembro", button: "Salvar ganho" },
  { value: "bill", label: "A pagar", icon: CalendarClock, color: "var(--warning)", hint: "Conta que vence todo mês. O app te avisa antes e você confirma quando pagar.", example: "", button: "Salvar conta" },
];

/**
 * Formulário do Anotar (Gasto, Ganho ou A pagar) e do Editar (só Gasto ou Ganho).
 * "A pagar" guarda uma conta que vence todo mês: o app avisa antes, e você confirma quando pagar.
 */
export function TransactionForm({ today, editId, initial: given, startKind, bills = [], recurring = [], installments = [], favorites, pushKey, quick, canSplit, allowFuture, custom = [], canCreate }: {
  today: string; editId?: number; initial?: Initial; startKind?: Kind; bills?: BillItem[]; recurring?: RecurringItem[];
  installments?: InstallmentItem[]; // compras parceladas com parcelas ainda por vir
  canSplit?: boolean; // "Parcelado" (só no Anotar, depois do SQL das parcelas)
  allowFuture?: boolean; // editando uma parcela de um mês que ainda não chegou
  custom?: CustomCategory[]; // categorias que a pessoa criou
  canCreate?: boolean; // "+ Nova" e "Editar" na janela de categorias (depois do SQL das categorias)
  quick?: { consented: boolean }; // "Escreva do seu jeito" (só no Anotar, quando a IA está ativada)
  pushKey?: string; // chave pública das notificações: mostra o convite "Ativar avisos" perto das contas
  favorites?: string[]; // as 5 categorias de gasto mais usadas (aparecem primeiro na janela)
}) {
  // O que a IA preencheu a partir da frase. Trocar a "key" do formulário faz os campos voltarem com esses valores.
  const [filled, setFilled] = useState<Initial | null>(null);
  const [formKey, setFormKey] = useState(0);
  const initial = filled ?? given;
  const [kind, setKind] = useState<Kind>(initial?.kind ?? startKind ?? "expense");
  // A categoria escolhida (um campo só; tocando nele abre a janela com todas)
  const BILL_DEFAULT = "💡 Contas";
  const [category, setCategory] = useState(initial?.category ?? (startKind === "bill" ? BILL_DEFAULT : ""));
  const [picking, setPicking] = useState(false);
  const latest = useRef(category);
  useEffect(() => {
    latest.current = category;
  });
  // Data: "Hoje" e "Ontem" num toque; "Outro dia" abre o calendário do celular
  const yesterday = new Date(Date.parse(today + "T00:00:00Z") - 86_400_000).toISOString().slice(0, 10);
  const startDate = initial?.date ?? today;
  const [dateMode, setDateMode] = useState<"today" | "yesterday" | "other">(
    startDate === today ? "today" : startDate === yesterday ? "yesterday" : "other",
  );
  const dateInput = useRef<HTMLInputElement>(null);
  const [celebrate, setCelebrate] = useState(false);
  const [remembered, setRemembered] = useState(false); // "Usei a mesma categoria da última vez"
  const [created, setCreated] = useState<Record<"expense" | "income", string[]>>({ expense: [], income: [] });
  // Compra parcelada: em quantas vezes, se o valor digitado é o total ou o de cada parcela, e quando cai a 1ª
  const [split, setSplit] = useState(false);
  const [more, setMore] = useState(false); // "Mais opções" aberto
  const [times, setTimes] = useState(10);
  const [mode, setMode] = useState<"total" | "parcela">("total");
  const [firstNext, setFirstNext] = useState(true);
  const [amountText, setAmountText] = useState(given?.amount ?? "");
  const isBill = kind === "bill";
  const save = editId ? updateTransaction.bind(null, editId) : isBill ? addBill : addTransaction;
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, form) => {
    // Sem categoria: abre a janela para escolher
    if (!form.get("category")) {
      setPicking(true);
      return { error: "Escolha uma categoria." };
    }
    const result = await save(prev, form);
    if (result.ok) {
      (document.getElementById("transaction-form") as HTMLFormElement)?.reset();
      if (filled) { setFilled(null); setFormKey((k) => k + 1); }
      setRemembered(false);
      setSplit(false);
      setMode("total");
      setFirstNext(true);
      setAmountText("");
      setDateMode("today");
      setCategory(isBill ? BILL_DEFAULT : "");
      haptic();
      setCelebrate(true);
    }
    return result;
  }, {});

  useEffect(() => {
    if (!celebrate) return;
    const timer = setTimeout(() => setCelebrate(false), 1400);
    return () => clearTimeout(timer);
  }, [celebrate]);

  // As do app (sem "Outros", que a janela põe no fim) e as que a pessoa criou deste tipo
  const groupKind = kind === "income" ? "income" : "expense";
  const builtIn = (kind === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).filter((c) => c !== OTHERS);
  const mine = custom.filter((c) => c.kind === groupKind);
  const fixed = recurring.filter((r) => r.kind === kind);
  const kinds = editId ? KINDS.filter((k) => k.value !== "bill") : KINDS;
  const current = KINDS.find((k) => k.value === kind)!;
  const index = kinds.findIndex((k) => k.value === kind);
  const choose = (k: Kind) => {
    // Gasto e A pagar usam as mesmas categorias; para Ganho, começa sem nenhuma
    const sameGroup = (k === "income") === (kind === "income");
    setKind(k);
    if (k === "bill" && !category) setCategory(BILL_DEFAULT);
    else if (!sameGroup) setCategory(k === "bill" ? BILL_DEFAULT : "");
    setRemembered(false);
    setSplit(false);
  };
  const splitting = split && kind === "expense" && !editId;
  // Prévia: "10x de R$ 200,00" ou "Total: R$ 2.199,00"
  const typed = parseBRL(amountText);
  const parts = typed > 0 && (mode === "parcela" || typed >= times) ? installmentAmounts(typed, times, mode) : null;

  /**
   * "Lembrar a categoria": ao sair da descrição, se nenhuma categoria foi escolhida,
   * marca a que a pessoa usou da última vez com essa mesma descrição (ex.: "Uber" → Transporte).
   */
  async function remember(input: HTMLInputElement) {
    if (editId || isBill || latest.current || input.value.trim().length < 2) return;
    const found = await rememberCategory(kind, input.value).catch(() => null);
    if (!found || latest.current) return; // a pessoa pode ter escolhido enquanto o app procurava
    setCategory(found);
    setRemembered(true);
  }

  /** Criou uma categoria no "+ Nova": ela já fica escolhida e a janela fecha. */
  function onCreated(created: string) {
    setCreated((prev) => ({ ...prev, [groupKind]: [...prev[groupKind], created] }));
    setCategory(created);
    setRemembered(false);
    setPicking(false);
  }

  /** Renomeou ou apagou uma categoria da pessoa: se era a escolhida, o campo acompanha. */
  function onChanged(from: string, to: string | null) {
    setCreated((prev) => ({ expense: prev.expense.filter((c) => c !== from), income: prev.income.filter((c) => c !== from) }));
    if (category === from) setCategory(to ?? "");
  }

  function applyFill(f: PhraseFill) {
    setFilled({ kind: f.kind, amount: f.amount, category: f.category, description: f.description, date: f.date });
    setKind(f.kind);
    setCategory(f.category);
    setDateMode(f.date === today ? "today" : f.date === yesterday ? "yesterday" : "other");
    setAmountText(f.amount);
    setFormKey((k) => k + 1);
  }

  return (
    <>
      {quick && !editId && !isBill && <QuickEntry consented={quick.consented} onFill={applyFill} active={filled !== null} />}

      <form key={formKey} id="transaction-form"
        // Sem categoria: abre a janela antes de enviar. Com erro, nada do que foi digitado se perde.
        onSubmit={(e) => { if (!category) { e.preventDefault(); setPicking(true); return; } keepOnError(action)(e); }}
        className={`space-y-5 ${quick && !editId && !isBill ? "mt-4" : ""}`}>
        <input type="hidden" name="kind" value={kind} />
        {splitting && (
          <>
            <input type="hidden" name="parcelado" value="on" />
            <input type="hidden" name="vezes" value={times} />
            <input type="hidden" name="modo" value={mode} />
            <input type="hidden" name="primeira" value={firstNext ? "proximo" : "este"} />
          </>
        )}
        <div>
          {/* Seletor com um "botão" que desliza até a opção escolhida; a cor fica só no ícone dela */}
          <div className={`relative grid rounded-2xl border border-line bg-card p-1 ${kinds.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
            <span aria-hidden className="nf-seg absolute top-1 bottom-1 rounded-xl bg-bg shadow-sm ring-1 ring-line"
              style={{ width: `calc((100% - 0.5rem) / ${kinds.length})`, left: `calc(0.25rem + ${index} * (100% - 0.5rem) / ${kinds.length})` }} />
            {kinds.map((k) => {
              const on = kind === k.value;
              const Icon = k.icon;
              return (
                <button key={k.value} type="button" onClick={() => choose(k.value)} aria-pressed={on}
                  className={`relative flex items-center justify-center gap-1.5 rounded-xl py-2.5 font-semibold transition-colors ${on ? "text-fg" : "text-muted"}`}>
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg transition-colors"
                    style={on ? { color: k.color, background: `color-mix(in srgb, ${k.color} 16%, transparent)` } : undefined}>
                    <Icon size={15} strokeWidth={2.6} />
                  </span>
                  {k.label}
                </button>
              );
            })}
          </div>
          <p key={kind} className="nf-fade-in mt-2.5 flex gap-2 px-1 text-sm text-muted">
            <Info size={16} className="mt-0.5 flex-none" /> {current.hint}
          </p>
        </div>

        <label className="block">
          <span className="text-sm text-muted">{splitting ? (mode === "total" ? "Valor total da compra" : "Valor de cada parcela") : "Valor"}</span>
          <div className="mt-1 flex items-baseline gap-2 border-b-2 pb-1 transition-colors" style={{ borderColor: current.color }}>
            <span className="text-2xl font-bold text-muted">R$</span>
            <MoneyInput name="amount" placeholder="0,00" required defaultValue={initial?.amount} onValueChange={setAmountText}
              className="w-full bg-transparent text-4xl font-extrabold outline-none" />
          </div>
        </label>

        <div>
          <p className="mb-2 text-sm text-muted" id="categoria-label">Categoria</p>
          <input type="hidden" name="category" value={category} />
          {/* Um campo só: mostra a escolhida; tocando, abre a janela com todas */}
          <button type="button" onClick={() => setPicking(true)} aria-labelledby="categoria-label categoria-valor"
            className={`flex w-full items-center gap-3 rounded-2xl border-2 px-3.5 py-3 text-left transition-colors ${category ? "border-primary/60 bg-card" : "border-dashed border-line"}`}>
            {category ? (
              <CategoryIcon category={category} size={38} />
            ) : (
              <span className="flex h-[38px] w-[38px] flex-none items-center justify-center rounded-full bg-card text-muted"><LayoutGrid size={18} /></span>
            )}
            <span id="categoria-valor" className={`min-w-0 flex-1 truncate ${category ? "text-lg font-semibold" : "text-muted"}`}>
              {category ? categoryName(category) : "Toque para escolher"}
            </span>
            <span className="flex flex-none items-center gap-1 text-sm font-semibold text-primary">
              {category ? "Trocar" : "Escolher"} <ChevronDown size={16} />
            </span>
          </button>
        </div>

        {isBill ? (
          <>
            <label className="block">
              <span className="text-sm text-muted">Nome da conta</span>
              <input name="name" maxLength={60} placeholder="Ex.: Luz, Internet, Aluguel" required autoComplete="off"
                className="mt-1 w-full rounded-2xl bg-card px-4 py-3 outline-none" />
            </label>
            <label className="block">
              <span className="text-sm text-muted">Vence todo dia</span>
              <input name="dueDay" type="number" inputMode="numeric" min={1} max={31} placeholder="Ex.: 10" required
                className="mt-1 w-full rounded-2xl bg-card px-4 py-3 outline-none" />
            </label>
          </>
        ) : (
          <>
            <label className="block">
              <span className="text-sm text-muted">Descrição (opcional)</span>
              <input name="description" maxLength={100} placeholder={current.example} defaultValue={initial?.description}
                onBlur={(e) => remember(e.currentTarget)} onInput={() => setRemembered(false)}
                className="mt-1 w-full rounded-2xl bg-card px-4 py-3 outline-none" />
            </label>
            {remembered && (
              <p role="status" className="nf-fade-in -mt-3 flex items-center gap-1.5 px-1 text-sm text-muted">
                <Check size={15} className="text-income" /> Marquei a mesma categoria da última vez.
              </p>
            )}

            <fieldset>
              <legend className="mb-2 text-sm text-muted">{splitting ? "Data da compra" : "Data"}</legend>
              <div className="flex gap-2">
                {([["today", "Hoje"], ["yesterday", "Ontem"], ["other", "Outro dia"]] as const).map(([mode, label]) => (
                  <button key={mode} type="button" aria-pressed={dateMode === mode}
                    onClick={() => {
                      setDateMode(mode);
                      if (mode === "other") setTimeout(() => dateInput.current?.showPicker?.(), 0);
                    }}
                    className={`flex items-center gap-1.5 rounded-full border px-4 py-2 transition-colors ${
                      dateMode === mode ? "border-primary bg-primary/15 font-semibold" : "border-line"
                    }`}>
                    {mode === "other" && <CalendarDays size={16} />}
                    {label}
                  </button>
                ))}
              </div>
              {dateMode === "other" ? (
                <input ref={dateInput} name="date" type="date" defaultValue={startDate === today || startDate === yesterday ? "" : startDate}
                  max={allowFuture ? undefined : today} required aria-label="Escolha a data"
                  className="mt-2 w-full rounded-2xl bg-card px-4 py-3 outline-none" />
              ) : (
                <input type="hidden" name="date" value={dateMode === "today" ? today : yesterday} />
              )}
            </fieldset>
          </>
        )}

        {/* Hick e Tesler: a tela começa enxuta; parcelar e repetir ficam em "Mais opções" */}
        {!editId && !isBill && (
          <div className="rounded-2xl border border-line">
            <button type="button" aria-expanded={more} onClick={() => { if (more) setSplit(false); setMore(!more); }}
              className="flex w-full items-center gap-3 px-4 py-3.5 text-left">
              <SlidersHorizontal size={20} className="flex-none text-primary" aria-hidden />
              <span className="flex-1">
                <span className="block font-semibold">Mais opções</span>
                <span className="text-sm text-muted">{kind === "expense" && canSplit ? "Parcelado, repetir todo mês" : "Repetir todo mês"}</span>
              </span>
              <ChevronDown size={20} className={`flex-none text-muted transition-transform ${more ? "rotate-180" : ""}`} aria-hidden />
            </button>
            {more && (
              <div className="nf-fade-in space-y-3 px-4 pb-4">
            {canSplit && kind === "expense" && (
          <div className="space-y-3">
            <div className="flex gap-2" role="group" aria-label="Forma de pagamento">
              {([[false, "À vista"], [true, "Parcelado"]] as const).map(([value, label]) => (
                <button key={label} type="button" aria-pressed={split === value} onClick={() => setSplit(value)}
                  className={`flex-1 rounded-full border py-2 font-semibold transition-colors ${split === value ? "border-primary bg-primary/15" : "border-line text-muted"}`}>
                  {label}
                </button>
              ))}
            </div>
            {splitting && (
              <div className="nf-fade-in space-y-3.5 rounded-2xl bg-card p-4">
                <label className="flex items-center justify-between gap-3">
                  <span className="font-semibold">Em quantas vezes?</span>
                  <select value={times} onChange={(e) => setTimes(Number(e.target.value))} aria-label="Número de parcelas"
                    className="rounded-xl border border-line bg-bg px-3 py-2 font-bold">
                    {Array.from({ length: MAX_INSTALLMENTS - MIN_INSTALLMENTS + 1 }, (_, i) => i + MIN_INSTALLMENTS).map((n) => (
                      <option key={n} value={n}>{n}x</option>
                    ))}
                  </select>
                </label>
                <div>
                  <p className="mb-1.5 text-sm text-muted">Você sabe:</p>
                  <div className="grid grid-cols-2 gap-2">
                    {([["total", "O valor total"], ["parcela", "O valor da parcela"]] as const).map(([value, label]) => (
                      <button key={value} type="button" aria-pressed={mode === value} onClick={() => setMode(value)}
                        className={`rounded-xl border py-2 text-sm font-semibold ${mode === value ? "border-primary bg-primary/15" : "border-line text-muted"}`}>
                        {label}
                      </button>
                    ))}
                  </div>
                  <p className="mt-1.5 text-xs text-muted">Com juros? Escolha &ldquo;O valor da parcela&rdquo; e digite o que vem na fatura.</p>
                </div>
                <p className="rounded-xl bg-bg px-3.5 py-2.5 text-center" aria-live="polite">
                  {!parts ? <span className="text-muted">Digite o valor acima</span>
                    : mode === "total" ? <>{times}x de <b>{toBRL(parts[parts.length - 1])}</b>{parts[0] !== parts[parts.length - 1] && <span className="text-sm text-muted"> (a 1ª de {toBRL(parts[0])})</span>}</>
                    : <>Total: <b>{toBRL(parts.reduce((a, b) => a + b, 0))}</b> <span className="text-sm text-muted">em {times}x</span></>}
                </p>
                <div>
                  <p className="mb-1.5 text-sm text-muted">A 1ª parcela cai:</p>
                  <div className="grid grid-cols-2 gap-2">
                    {([[false, "Este mês"], [true, "Mês que vem"]] as const).map(([value, label]) => (
                      <button key={label} type="button" aria-pressed={firstNext === value} onClick={() => setFirstNext(value)}
                        className={`rounded-xl border py-2 text-sm font-semibold ${firstNext === value ? "border-primary bg-primary/15" : "border-line text-muted"}`}>
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {!splitting && (
          <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-line p-4">
            <Repeat size={20} className="flex-none text-primary" />
            <span className="flex-1">
              <span className="block font-semibold">Repetir todo mês</span>
              <span className="text-sm text-muted">
                Para valores fixos cobrados sozinhos, como assinaturas. Para luz, água ou boleto, use{" "}
                <button type="button" className="font-semibold text-primary underline" onClick={(e) => { e.preventDefault(); choose("bill"); }}>A pagar</button>.
              </span>
            </span>
            <input type="checkbox" name="repeat" className="h-5 w-5 accent-[var(--primary)]" />
          </label>
        )}

              </div>
            )}
          </div>
        )}

        {state.error && <p role="alert" className="font-semibold text-expense">{state.error}</p>}
        {state.ok && !celebrate && <p className="font-semibold text-income">{state.ok}</p>}

        {/* Lei de Fitts: o botão fica grudado logo acima da barra de baixo, sempre ao alcance do polegar */}
        <div className="nf-save sticky bottom-[calc(env(safe-area-inset-bottom)+4.9rem)] z-10 -mx-4 px-4 pt-3 pb-1 md:static md:mx-0 md:p-0">
          <button disabled={pending} className="w-full rounded-2xl bg-primary py-4 text-lg font-bold text-white transition-transform active:scale-[0.98] disabled:opacity-60">
            {pending ? "Salvando..." : editId ? "Salvar alterações" : splitting ? "Salvar compra parcelada" : current.button}
          </button>
        </div>
      </form>

      {isBill && bills.length > 0 && (
        <SavedList title="Suas contas" items={bills.map((b) => ({
          key: b.id, category: b.category, name: b.name, detail: `Todo dia ${b.dueDay} · ${toBRL(b.amountCents)}`,
          remove: deleteBill.bind(null, b.id), removeLabel: `Apagar a conta ${b.name}`,
        }))} />
      )}
      {isBill && bills.length > 0 && pushKey && <PushHint publicKey={pushKey} />}

      {!editId && kind === "expense" && installments.length > 0 && (
        <SavedList title="Suas compras parceladas" items={installments.map((p) => ({
          key: p.group, category: p.category, name: p.name,
          detail: `${p.paid} de ${p.total} pagas · faltam ${toBRL(p.remainingCents)}`,
          remove: deleteInstallmentPurchase.bind(null, p.group, undefined), removeLabel: `Apagar a compra parcelada ${p.name}`,
        }))} />
      )}

      {!editId && !isBill && fixed.length > 0 && (
        <SavedList title={kind === "income" ? "Seus ganhos fixos" : "Seus gastos fixos"} items={fixed.map((r) => ({
          key: r.id, category: r.category, name: r.name, detail: `Todo dia ${r.dayOfMonth} · ${toBRL(r.amountCents)}`,
          remove: deleteRecurring.bind(null, r.id), removeLabel: `Parar de repetir ${r.name}`,
        }))} />
      )}

      {picking && (
        <CategoryPicker kind={groupKind} builtIn={builtIn} favorites={favorites} mine={mine} created={created[groupKind]}
          total={new Set([...custom.map((c) => c.category), ...created.expense, ...created.income]).size} selected={category} canCreate={canCreate}
          onPick={(c) => { setCategory(c); setRemembered(false); setPicking(false); }}
          onCreated={onCreated} onChanged={onChanged} onClose={() => setPicking(false)} />
      )}

      {/* Confirmação animada: um ✓ verde que aparece e some */}
      {celebrate && (
        <div role="status" aria-live="polite" className="pointer-events-none fixed inset-0 z-[70] flex items-center justify-center">
          <div className="nf-pop flex flex-col items-center gap-3 rounded-3xl bg-bg/95 px-8 py-6 shadow-2xl ring-1 ring-line">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-income text-white">
              <Check size={36} strokeWidth={3} className="nf-check" />
            </span>
            <div className="text-center">
              <p className="font-bold">{state.ok}</p>
              {state.detail && <p className="text-sm text-muted">{state.detail}</p>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** Lista embaixo do formulário: contas a vencer ou gastos fixos, com a lixeira para apagar. */
function SavedList({ title, items }: {
  title: string;
  items: { key: number | string; category: string; name: string; detail: string; remove: () => Promise<void>; removeLabel: string }[];
}) {
  return (
    <section className="mt-8">
      <h2 className="font-bold">{title}</h2>
      <ul className="mt-1 divide-y divide-line">
        {items.map((i) => (
          <li key={i.key} className="flex items-center gap-3 py-2.5">
            <CategoryIcon category={i.category} size={38} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{i.name}</p>
              <p className="text-sm text-muted">{i.detail}</p>
            </div>
            <form action={i.remove}>
              <button aria-label={i.removeLabel} className="flex h-10 w-10 items-center justify-center rounded-full text-muted hover:text-expense">
                <Trash2 size={18} />
              </button>
            </form>
          </li>
        ))}
      </ul>
    </section>
  );
}
