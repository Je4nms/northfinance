"use client";
// Contas a vencer no Início: uma linha discreta que abre uma janela por baixo com as contas,
// a confirmação do pagamento (valor grande, que dá para ajustar) e o "✓" no final.
// Interface otimista: o "✓" aparece no mesmo toque e o servidor confirma por trás.
// Se o servidor recusar, volta para a confirmação com o valor digitado e a mensagem.
import { CalendarDays, Check, ChevronRight, Plus, Tag } from "lucide-react";
import Link from "next/link";
import { startTransition, useState } from "react";

import { payBill, type PayState } from "@/app/actions";
import { CategoryIcon } from "@/components/category-icon";
import { Sheet } from "@/components/sheet";
import { MoneyInput } from "@/components/money-input";
import { categoryName } from "@/lib/categories";
import { haptic } from "@/lib/haptic";
import { centsToInput, parseBRL, toBRL } from "@/lib/money";

export type SheetBill = {
  id: number;
  name: string;
  amountCents: number;
  category: string;
  label: string; // "Vence amanhã", "Venceu há 2 dias", "Dia 20"
  tone: "late" | "today" | "soon" | "later";
};

const TONE_TEXT = { late: "text-expense", today: "text-warning", soon: "text-warning", later: "text-muted" };
const TONE_DOT = { late: "bg-expense", today: "bg-warning", soon: "bg-warning", later: "bg-muted" };

type Done = NonNullable<PayState["done"]>;
// No "done", nextDue fica null até o servidor responder (o resto já é sabido na hora do toque)
type Step =
  | { kind: "list" }
  | { kind: "confirm"; bill: SheetBill; amount?: string; error?: string }
  | { kind: "done"; done: Omit<Done, "nextDue"> & { nextDue: string | null } };

export function BillsSheet({ bills, hide, todayLabel }: { bills: SheetBill[]; hide: boolean; todayLabel: string }) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>({ kind: "list" });
  // Contas pagas agora, escondidas na hora. Guarda o vencimento de quando foi paga: quando a tela
  // recarrega, a conta volta com o vencimento do mês que vem e aparece de novo, como deve.
  const [paid, setPaid] = useState<{ id: number; label: string }[]>([]);
  const shown = bills.filter((b) => !paid.some((p) => p.id === b.id && p.label === b.label));
  const due = shown.filter((b) => b.tone !== "later");

  const pay = (bill: SheetBill, form: FormData) => {
    const text = String(form.get("amount") ?? "");
    const amountCents = parseBRL(text);
    if (amountCents <= 0) {
      setStep({ kind: "confirm", bill, amount: text, error: "Coloque o valor pago." });
      return;
    }
    haptic();
    setPaid((list) => [...list, { id: bill.id, label: bill.label }]);
    setStep({ kind: "done", done: { name: bill.name, amountCents, nextDue: null } });
    startTransition(async () => {
      const result = await payBill(bill.id, {}, form);
      if (result.done) {
        const done = result.done;
        setStep((s) => (s.kind === "done" ? { kind: "done", done } : s));
      } else {
        // Não deu: a conta volta para a lista e a confirmação reabre com o valor e o aviso
        setPaid((list) => list.filter((p) => p.id !== bill.id));
        setStep({ kind: "confirm", bill, amount: text, error: result.error });
        setOpen(true);
      }
    });
  };

  const close = () => {
    setOpen(false);
    setStep({ kind: "list" });
  };

  return (
    <>
      {due.length > 0 && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex w-full items-center gap-3 rounded-2xl bg-card px-4 py-3 text-left"
        >
          <span className={`h-2 w-2 flex-none rounded-full ${TONE_DOT[due[0].tone]}`} aria-hidden />
          <span className="min-w-0 flex-1 truncate">
            <b className="font-semibold">{due[0].name}</b> {due[0].label.toLowerCase()}
            {due.length > 1 && <span className="text-muted"> · +{due.length - 1} {due.length === 2 ? "conta" : "contas"}</span>}
          </span>
          <ChevronRight size={18} className="flex-none text-muted" />
        </button>
      )}

      {open && (
        <Sheet onClose={close} title={step.kind === "list" ? "Contas a vencer" : step.kind === "confirm" ? "Confirmar pagamento" : "Pagamento confirmado"}>
          {step.kind === "list" && (
            <ul className="divide-y divide-line">
              {shown.map((b) => (
                <li key={b.id} className="flex items-center gap-3 py-3">
                  <CategoryIcon category={b.category} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{b.name}</p>
                    <p className={`text-sm font-medium ${TONE_TEXT[b.tone]}`}>{b.label}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold tabular-nums">{hide ? "R$ •••••" : toBRL(b.amountCents)}</p>
                    <button type="button" onClick={() => setStep({ kind: "confirm", bill: b })} className="mt-0.5 text-sm font-semibold text-primary">
                      Paguei
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {step.kind === "list" && (
            <Link href="/anotar?tipo=conta" onClick={close} className="mt-2 flex items-center justify-center gap-2 rounded-2xl bg-card py-3.5 font-semibold">
              <Plus size={18} /> Nova conta
            </Link>
          )}
          {step.kind === "confirm" && (
            <Confirm
              key={`${step.bill.id}-${step.error ?? ""}`}
              bill={step.bill}
              amount={step.amount}
              error={step.error}
              todayLabel={todayLabel}
              onBack={() => setStep({ kind: "list" })}
              onPay={(form) => pay(step.bill, form)}
            />
          )}
          {step.kind === "done" && (
            <div className="flex flex-col items-center pt-2 pb-4 text-center">
              <span className="nf-pop-in flex h-18 w-18 items-center justify-center rounded-full bg-primary text-white">
                <Check size={38} strokeWidth={3} className="nf-check" />
              </span>
              <p className="mt-4 text-xl font-extrabold">Conta paga</p>
              <p className="mt-1 text-muted">
                {step.done.name}: {toBRL(step.done.amountCents)} lançado nos gastos.
                <br />
                Próximo vencimento:{" "}
                {step.done.nextDue ?? <span aria-label="calculando" className="nf-bone inline-block h-4 w-12 rounded align-middle" />}.
              </p>
              <button type="button" onClick={close} className="mt-6 w-full rounded-2xl bg-card py-3.5 font-semibold">
                Fechar
              </button>
            </div>
          )}
        </Sheet>
      )}
    </>
  );
}

/** Tela de confirmação: o valor grande no meio, a data e a categoria, e um botão principal. */
function Confirm({ bill, amount, error, todayLabel, onBack, onPay }: {
  bill: SheetBill;
  amount?: string;
  error?: string;
  todayLabel: string;
  onBack: () => void;
  onPay: (form: FormData) => void;
}) {
  return (
    <form
      // Sem transição aqui: o "✓" precisa aparecer no mesmo toque (a transição esperaria o servidor).
      // preventDefault também impede o React de limpar o valor digitado.
      onSubmit={(e) => { e.preventDefault(); onPay(new FormData(e.currentTarget)); }} className="flex flex-col items-center text-center">
      <CategoryIcon category={bill.category} size={56} />
      <p className="mt-3 text-sm text-muted">Pagamento da conta</p>
      <p className="text-xl font-extrabold">{bill.name}</p>

      <label className="mt-5 block">
        <span className="text-sm text-muted">Valor pago</span>
        <span className="mt-1 flex items-baseline justify-center gap-1.5 border-b-2 border-primary px-2 pb-1">
          <span className="text-2xl font-bold text-muted">R$</span>
          <MoneyInput
            name="amount"
            defaultValue={amount ?? centsToInput(bill.amountCents)}
            aria-label={`Valor pago da conta ${bill.name}`}
            className="w-44 bg-transparent text-center text-4xl font-extrabold tracking-tight tabular-nums outline-none"
          />
        </span>
      </label>
      <p className="mt-2 text-xs text-muted">Toque no valor para ajustar</p>

      <div className="mt-4 flex items-center gap-5 text-sm text-muted">
        <span className="flex items-center gap-1.5"><CalendarDays size={16} /> Pago hoje, {todayLabel}</span>
        <span className="flex items-center gap-1.5"><Tag size={16} /> {categoryName(bill.category)}</span>
      </div>

      {error && <p role="alert" className="mt-3 text-sm font-semibold text-expense">{error}</p>}

      <button className="mt-6 w-full rounded-2xl bg-primary py-4 text-lg font-bold text-white">
        Confirmar pagamento
      </button>
      <button type="button" onClick={onBack} className="mt-2 w-full py-3 font-semibold text-muted">
        Agora não
      </button>
    </form>
  );
}
