"use client";
// "Falar ou escrever": uma linha discreta no topo do Anotar. Tocando, abre uma janela com o microfone e um campo de texto;
// a IA lê a frase e preenche o formulário. Nada é salvo aqui: a pessoa confere e toca no botão de salvar, como sempre.
import { ChevronRight, Lock, Mic, Sparkles } from "lucide-react";
import { useState } from "react";

import { acceptAiConsent, fillFromPhrase, type PhraseFill } from "@/app/actions";
import { Sheet } from "@/components/sheet";
import { useSpeech } from "@/lib/speech";

const MAX = 200;

export function QuickEntry({ consented: startConsented, onFill, active }: {
  consented: boolean; onFill: (fill: PhraseFill) => void;
  active: boolean; // o formulário ainda está com o que a IA preencheu (some o "Pronto!" depois de salvar)
}) {
  const [open, setOpen] = useState(false);
  const [consented, setConsented] = useState(startConsented);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null); // "Pronto! Confira..." embaixo da linha

  const speech = useSpeech({
    onText: (t) => { setText(t); setError(null); },
    onDone: (t) => fill(t), // terminou de falar: preenche sozinho
    onError: setError,
  });

  async function fill(phrase = text) {
    if (!phrase.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await fillFromPhrase(phrase);
      if (result.fill) {
        onFill(result.fill);
        const verb = result.fill.kind === "income" ? "Salvar ganho" : "Salvar gasto";
        setDone(result.fill.more ? `Preenchi o primeiro. Confira e toque em ${verb}; anote o outro depois.` : `Pronto! Confira abaixo e toque em ${verb}.`);
        setText("");
        setOpen(false);
      } else {
        setError(result.error ?? "Não entendi. Tente de novo.");
      }
    } catch {
      setError("Sem conexão. Tente de novo ou preencha abaixo.");
    } finally {
      setBusy(false);
    }
  }

  function close() {
    speech.stop();
    setOpen(false);
    setError(null);
  }

  return (
    <div>
      <button type="button" onClick={() => { setOpen(true); setDone(null); }}
        className="flex w-full items-center gap-3 rounded-2xl bg-card px-4 py-3 text-left">
        <Sparkles size={20} className="flex-none text-primary" />
        <span className="min-w-0 flex-1 truncate font-semibold">Falar ou escrever</span>
        <ChevronRight size={18} className="flex-none text-muted" />
      </button>
      {done && active && <p role="status" className="nf-fade-in mt-2 px-1 text-sm font-semibold text-income">{done}</p>}

      {open && (
        <Sheet title={consented ? "Falar ou escrever" : "Antes de usar a IA"} onClose={close}>
          {!consented ? (
            <div className="space-y-4 pb-1">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/15 text-primary"><Lock size={22} /></span>
              <p className="text-muted">
                Para entender, a sua frase é enviada à <b className="text-fg">Anthropic</b>, a empresa da IA. Só a frase: seu nome,
                e-mail e histórico não vão junto, e nada é usado para treinar a IA.
              </p>
              <p className="text-sm text-muted">
                Se você falar, o próprio celular transforma a voz em texto (pelo Google ou pela Apple). A IA só preenche; quem salva é você.
              </p>
              <button type="button" onClick={async () => { await acceptAiConsent(); setConsented(true); }}
                className="w-full rounded-2xl bg-primary py-4 text-lg font-bold text-white">
                Aceitar e continuar
              </button>
              <button type="button" onClick={close} className="w-full py-2 font-semibold text-muted">Agora não</button>
            </div>
          ) : (
            <div className="pb-1">
              <p className="text-muted">Diga o que você gastou ou ganhou, do seu jeito.</p>

              {speech.supported && (
                <div className="flex flex-col items-center py-5">
                  <button type="button" disabled={busy} onClick={speech.listening ? speech.stop : speech.start}
                    aria-label={speech.listening ? "Parar de ouvir" : "Falar"} aria-pressed={speech.listening}
                    className={`relative flex h-20 w-20 items-center justify-center rounded-full text-white transition-transform active:scale-95 disabled:opacity-60 ${
                      speech.listening ? "bg-expense" : "bg-primary"
                    }`}>
                    {speech.listening && <span aria-hidden className="nf-listen absolute inset-0 rounded-full bg-expense" />}
                    <Mic size={34} className="relative" />
                  </button>
                  <p className="mt-3 font-semibold" aria-live="polite">
                    {busy ? "Lendo..." : speech.listening ? "Estou ouvindo... pode falar" : "Toque e fale"}
                  </p>
                  <p className="mt-1 min-h-6 px-2 text-center text-lg">
                    {text && (speech.listening || busy) ? <>&ldquo;{text}&rdquo;</> : <span className="text-sm text-muted">Ex.: &ldquo;gastei 50 no mercado&rdquo;</span>}
                  </p>
                </div>
              )}

              {speech.supported && (
                <p className="my-1 flex items-center gap-3 text-sm text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">
                  ou escreva
                </p>
              )}
              <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); fill(); }}>
                <input value={speech.listening ? "" : text} maxLength={MAX} autoComplete="off" enterKeyHint="go" aria-label="Escreva o que gastou ou ganhou"
                  onChange={(e) => { setText(e.target.value); setError(null); }} disabled={speech.listening}
                  placeholder="Ex.: uber 25 ontem"
                  className="min-w-0 flex-1 rounded-xl bg-card px-3.5 py-3 outline-none" />
                <button disabled={busy || speech.listening || !text.trim()}
                  className={`flex-none rounded-xl px-4 font-semibold transition-opacity disabled:opacity-50 ${speech.supported ? "border border-primary text-primary" : "bg-primary text-white"}`}>
                  {busy ? "Lendo..." : "Preencher"}
                </button>
              </form>

              {error && <p role="alert" className="nf-fade-in mt-3 text-sm font-semibold text-expense">{error}</p>}
            </div>
          )}
        </Sheet>
      )}
    </div>
  );
}
