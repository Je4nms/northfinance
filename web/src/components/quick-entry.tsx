"use client";
// "Escreva do seu jeito": a pessoa escreve uma frase e a IA preenche o formulário do Anotar.
// Nada é salvo aqui: depois de preencher, a pessoa confere e toca no botão de salvar, como sempre.
import { Lock, Sparkles } from "lucide-react";
import { useState } from "react";

import { acceptAiConsent, fillFromPhrase, type PhraseFill } from "@/app/actions";

const MAX = 200;

export function QuickEntry({ consented: startConsented, onFill, active }: {
  consented: boolean; onFill: (fill: PhraseFill) => void;
  active: boolean; // o formulário ainda está com o que a IA preencheu (some o "Pronto!" depois de salvar)
}) {
  const [text, setText] = useState("");
  const [consented, setConsented] = useState(startConsented);
  const [asking, setAsking] = useState(false); // mostrando o aviso de privacidade
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "error" | "ok"; text: string } | null>(null);

  async function fill(justAccepted = false) {
    if (!text.trim() || busy) return;
    if (!consented && !justAccepted) return setAsking(true);
    setBusy(true);
    setMessage(null);
    try {
      const result = await fillFromPhrase(text);
      if (result.fill) {
        onFill(result.fill);
        setText("");
        const verb = result.fill.kind === "income" ? "Salvar ganho" : "Salvar gasto";
        setMessage({
          tone: "ok",
          text: result.fill.more ? `Preenchi o primeiro. Confira e toque em ${verb}; anote o outro depois.` : `Pronto! Confira abaixo e toque em ${verb}.`,
        });
      } else {
        setMessage({ tone: "error", text: result.error ?? "Não entendi. Tente de novo." });
      }
    } catch {
      setMessage({ tone: "error", text: "Sem conexão. Tente de novo ou preencha abaixo." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-line bg-card p-3.5">
      <label htmlFor="frase" className="flex items-center gap-2 text-sm font-semibold">
        <Sparkles size={16} className="text-primary" /> Escreva do seu jeito
      </label>
      <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); fill(); }}>
        <input id="frase" value={text} maxLength={MAX} autoComplete="off" enterKeyHint="go"
          onChange={(e) => { setText(e.target.value); setMessage(null); }}
          placeholder="Ex.: uber 25 ontem"
          className="min-w-0 flex-1 rounded-xl bg-bg px-3.5 py-2.5 outline-none" />
        <button disabled={busy || !text.trim()}
          className="flex-none rounded-xl bg-primary px-4 font-semibold text-white transition-opacity disabled:opacity-50">
          {busy ? "Lendo..." : "Preencher"}
        </button>
      </form>

      {asking && !consented && (
        <div className="nf-fade-in mt-3 space-y-3 rounded-xl bg-bg p-3.5 text-sm">
          <p className="flex items-center gap-2 font-bold"><Lock size={16} className="text-primary" /> Antes de usar a IA</p>
          <p className="text-muted">
            Para entender, a frase é enviada à <b className="text-fg">Anthropic</b>, a empresa da IA. Só a frase: seu nome, e-mail e
            histórico não vão junto, e nada é usado para treinar a IA. Ela só preenche; quem salva é você.
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={() => setAsking(false)} className="flex-1 rounded-xl py-2.5 font-semibold text-muted">Agora não</button>
            <button type="button" className="flex-1 rounded-xl bg-primary py-2.5 font-semibold text-white"
              onClick={async () => { await acceptAiConsent(); setConsented(true); setAsking(false); await fill(true); }}>
              Aceitar e preencher
            </button>
          </div>
        </div>
      )}

      {message && (message.tone === "error" || active) && (
        <p role={message.tone === "error" ? "alert" : "status"}
          className={`nf-fade-in mt-2 px-0.5 text-sm font-semibold ${message.tone === "error" ? "text-expense" : "text-income"}`}>
          {message.text}
        </p>
      )}
    </div>
  );
}
