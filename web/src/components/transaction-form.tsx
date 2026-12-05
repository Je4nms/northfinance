"use client";
// Formulário de lançamento: o mesmo para Anotar (novo) e Editar (já existente)
import { ArrowDown, ArrowUp, CalendarClock, CalendarDays, Check, ChevronDown, ChevronUp, Info, Repeat, Trash2, type LucideIcon } from "lucide-react";
import { useActionState, useEffect, useRef, useState } from "react";

import { addBill, addTransaction, deleteBill, deleteInstallmentPurchase, deleteRecurring, rememberCategory, updateTransaction, type FormState, type PhraseFill } from "@/app/actions";
import { CategoryGlyph, CategoryIcon } from "@/components/category-icon";
import { MoneyInput } from "@/components/money-input";
import { PushHint } from "@/components/notifications";
import { QuickEntry } from "@/components/quick-entry";
import { CategoryEditor, NewCategoryChip } from "@/components/category-editor";
import { categoryName, EXPENSE_CATEGORIES, INCOME_CATEGORIES, OTHERS, type CustomCategory } from "@/lib/categories";
import { haptic } from "@/lib/haptic";
import { installmentAmounts, MAX_INSTALLMENTS, MIN_INSTALLMENTS } from "@/lib/installments";
import { parseBRL, toBRL } from "@/lib/money";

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
  canCreate?: boolean; // mostra "+ Nova" (depois do SQL das categorias)
  quick?: { consented: boolean }; // "Escreva do seu jeito" (só no Anotar, quando a IA está ativada)
  pushKey?: string; // chave pública das notificações: mostra o convite "Ativar avisos" perto das contas
  favorites?: string[]; // as 5 categorias de gasto que aparecem primeiro
}) {
  // O que a IA preencheu a partir da frase. Trocar a "key" do formulário faz os campos voltarem com esses valores.
  const [filled, setFilled] = useState<Initial | null>(null);
  const [formKey, setFormKey] = useState(0);
  const initial = filled ?? given;
  const [allCategories, setAllCategories] = useState(false);
  // Ao recolher a lista, a categoria já escolhida continua aparecendo (e marcada)
  const [kept, setKept] = useState<string | null>(null);
  const [kind, setKind] = useState<Kind>(initial?.kind ?? startKind ?? "expense");
  // Data: "Hoje" e "Ontem" num toque; "Outro dia" abre o calendário do celular
  const yesterday = new Date(Date.parse(today + "T00:00:00Z") - 86_400_000).toISOString().slice(0, 10);
  const startDate = initial?.date ?? today;
  const [dateMode, setDateMode] = useState<"today" | "yesterday" | "other">(
    startDate === today ? "today" : startDate === yesterday ? "yesterday" : "other",
  );
  const dateInput = useRef<HTMLInputElement>(null);
  const [celebrate, setCelebrate] = useState(false);
  const [remembered, setRemembered] = useState(false); // "Usei a mesma categoria da última vez"
  const [creating, setCreating] = useState(false); // janela "Nova categoria"
  // Categoria recém-criada esperando aparecer na lista para ser marcada
  const toCheck = useRef<string | null>(null);
  const [created, setCreated] = useState<Record<"expense" | "income", string[]>>({ expense: [], income: [] });
  // Compra parcelada: em quantas vezes, se o valor digitado é o total ou o de cada parcela, e quando cai a 1ª
  const [split, setSplit] = useState(false);
  const [times, setTimes] = useState(10);
  const [mode, setMode] = useState<"total" | "parcela">("total");
  const [firstNext, setFirstNext] = useState(true);
  const [amountText, setAmountText] = useState(given?.amount ?? "");
  const isBill = kind === "bill";
  const save = editId ? updateTransaction.bind(null, editId) : isBill ? addBill : addTransaction;
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, form) => {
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
      setKept(null);
      setAllCategories(false);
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

  // Gastos e contas: só as 5 principais (e a já escolhida, no Editar), com "Mais categorias" para as outras
  // As do app, as que a pessoa criou (inclusive agora há pouco) e "Outros" sempre no fim
  const groupKind = kind === "income" ? "income" : "expense";
  const builtIn = (kind === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).filter((c) => c !== OTHERS);
  const mine = [...new Set([...custom.filter((c) => c.kind === groupKind).map((c) => c.category), ...created[groupKind]])];
  const all = [...builtIn, ...mine, OTHERS];
  const preselected = isBill ? "💡 Contas" : initial?.category;
  // Na ordem de uso (a mais usada primeiro); a já escolhida entra no fim, se não estiver entre elas
  const top = kind === "income" || !favorites
    ? all
    : [...new Set([...favorites, ...(preselected ? [preselected] : []), ...(kept ? [kept] : [])])];
  const categories = allCategories ? all : top;
  const fixed = recurring.filter((r) => r.kind === kind);
  const kinds = editId ? KINDS.filter((k) => k.value !== "bill") : KINDS;
  const current = KINDS.find((k) => k.value === kind)!;
  const index = kinds.findIndex((k) => k.value === kind);
  const choose = (k: Kind) => { setKind(k); setAllCategories(false); setKept(null); setRemembered(false); setSplit(false); };
  const splitting = split && kind === "expense" && !editId;
  // Prévia: "10x de R$ 200,00" ou "Total: R$ 2.199,00"
  const typed = parseBRL(amountText);
  const parts = typed > 0 && (mode === "parcela" || typed >= times) ? installmentAmounts(typed, times, mode) : null;

  /**
   * "Lembrar a categoria": ao sair da descrição, se nenhuma categoria foi escolhida,
   * marca a que a pessoa usou da última vez com essa mesma descrição (ex.: "Uber" → Transporte).
   */
  async function remember(input: HTMLInputElement) {
    const form = input.form;
    const picked = () => form?.querySelector("input[name=category]:checked");
    if (editId || isBill || !form || picked() || input.value.trim().length < 2) return;
    const category = await rememberCategory(kind, input.value).catch(() => null);
    if (!category || picked()) return; // a pessoa pode ter escolhido enquanto o app procurava
    setKept(category); // aparece na lista mesmo se não for uma das 5 principais
    setTimeout(() => {
      if (!picked() && check(category)) setRemembered(true);
    }, 0);
  }

  /** Marca a categoria na lista (depois que ela aparece na tela). */
  function check(category: string): boolean {
    const form = document.getElementById("transaction-form") as HTMLFormElement | null;
    const radio = [...(form?.querySelectorAll<HTMLInputElement>("input[name=category]") ?? [])].find((r) => r.value === category);
    if (radio) radio.checked = true;
    return Boolean(radio);
  }

  // Depois de cada desenho da tela, marca a categoria recém-criada (se ela já apareceu)
  useEffect(() => {
    if (toCheck.current && check(toCheck.current)) toCheck.current = null;
  });

  /** Criou uma categoria no "+ Nova": ela entra na lista e já fica marcada. */
  function onCreated(category: string, k: "expense" | "income") {
    setCreated((prev) => ({ ...prev, [k]: [...prev[k], category] }));
    setKept(category);
    setCreating(false);
    setRemembered(false);
    toCheck.current = category; // marca assim que a lista nova estiver na tela
  }

  function applyFill(f: PhraseFill) {
    setFilled({ kind: f.kind, amount: f.amount, category: f.category, description: f.description, date: f.date });
    setKind(f.kind);
    setAllCategories(false);
    setKept(f.category); // a categoria escolhida aparece mesmo se não for uma das 5 principais
    setDateMode(f.date === today ? "today" : f.date === yesterday ? "yesterday" : "other");
    setAmountText(f.amount);
    setFormKey((k) => k + 1);
  }

  return (
    <>
      {quick && !editId && !isBill && <QuickEntry consented={quick.consented} onFill={applyFill} active={filled !== null} />}

      <form key={formKey} id="transaction-form" action={action} className={`space-y-5 ${quick && !editId && !isBill ? "mt-4" : ""}`}>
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

        {canSplit && kind === "expense" && !editId && (
          <div className="-mt-1 space-y-3">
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

        <fieldset>
          <legend className="mb-2 text-sm text-muted">Categoria</legend>
          <div className="flex flex-wrap gap-2" key={kind}>
            {categories.map((c) => (
              <label key={c} className="cursor-pointer">
                <input type="radio" name="category" value={c} className="peer sr-only" required
                  defaultChecked={isBill ? c === "💡 Contas" : initial?.category === c} />
                <span className="flex items-center gap-2 rounded-full border border-line px-3.5 py-2 transition-colors peer-checked:border-primary peer-checked:bg-primary/15 peer-checked:font-semibold">
                  <CategoryGlyph category={c} />
                  {categoryName(c)}
                </span>
              </label>
            ))}
            {canCreate && <NewCategoryChip onClick={() => setCreating(true)} />}
          </div>
          {top.length < all.length && (
            allCategories ? (
              <button type="button" className="mt-2 flex items-center gap-1 text-sm font-semibold text-primary"
                onClick={(e) => {
                  const checked = e.currentTarget.form?.querySelector<HTMLInputElement>("input[name=category]:checked")?.value;
                  setKept(checked ?? null);
                  setAllCategories(false);
                }}>
                Menos categorias <ChevronUp size={16} />
              </button>
            ) : (
              <button type="button" onClick={() => setAllCategories(true)} className="mt-2 flex items-center gap-1 text-sm font-semibold text-primary">
                Mais categorias <ChevronDown size={16} />
              </button>
            )
          )}
        </fieldset>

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

        {!editId && !isBill && !splitting && (
          <label className="flex cursor-pointer items-center gap-3 rounded-2xl bg-card p-4">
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

        {state.error && <p role="alert" className="font-semibold text-expense">{state.error}</p>}
        {state.ok && !celebrate && <p className="font-semibold text-income">{state.ok}</p>}

        <button disabled={pending} className="w-full rounded-2xl bg-primary py-4 text-lg font-bold text-white transition-transform active:scale-[0.98] disabled:opacity-60">
          {pending ? "Salvando..." : editId ? "Salvar alterações" : splitting ? "Salvar compra parcelada" : current.button}
        </button>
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

      {creating && <CategoryEditor kind={groupKind} onSaved={onCreated} onClose={() => setCreating(false)} />}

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
