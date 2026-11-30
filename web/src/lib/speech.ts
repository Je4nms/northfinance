"use client";
// Voz em texto, pelo próprio navegador (Web Speech API): no Android usa o serviço do Google, no iPhone o da Apple.
// Não tem custo para o app. Onde o navegador não tem essa função, o microfone simplesmente não aparece.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

// O TypeScript ainda não traz os tipos do reconhecimento de voz: só o que o app usa
type Alternative = { transcript: string };
type Result = { isFinal: boolean; 0: Alternative };
type RecognitionEvent = { resultIndex: number; results: ArrayLike<Result> };
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};
type RecognitionClass = new () => Recognition;

function recognitionClass(): RecognitionClass | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionClass; webkitSpeechRecognition?: RecognitionClass };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const noop = () => () => {};

/** Mensagem simples para cada erro do microfone (null = não mostra nada). */
function errorMessage(code: string): string | null {
  if (code === "not-allowed" || code === "service-not-allowed") return "O microfone está bloqueado. Libere nos ajustes do celular ou escreva abaixo.";
  if (code === "no-speech") return "Não ouvi nada. Toque no microfone e fale de novo.";
  if (code === "network") return "Sem internet para ouvir agora. Escreva abaixo.";
  if (code === "aborted") return null;
  return "Não consegui ouvir. Tente de novo ou escreva abaixo.";
}

/**
 * Ouve uma frase em português. `onText` recebe o texto enquanto a pessoa fala;
 * `onDone` recebe a frase inteira quando ela para de falar.
 */
export function useSpeech({ onText, onDone, onError }: {
  onText: (text: string) => void; onDone: (text: string) => void; onError: (message: string) => void;
}) {
  // Só no navegador: no servidor (e na primeira montagem) é sempre "não tem"
  const supported = useSyncExternalStore(noop, () => recognitionClass() !== null, () => false);
  const [listening, setListening] = useState(false);
  const current = useRef<Recognition | null>(null);
  const handlers = useRef({ onText, onDone, onError });
  useEffect(() => {
    handlers.current = { onText, onDone, onError };
  });

  // Se a janela fechar no meio, para de ouvir
  useEffect(() => () => current.current?.abort(), []);

  const start = useCallback(() => {
    const Class = recognitionClass();
    if (!Class || current.current) return;
    const rec = new Class();
    rec.lang = "pt-BR";
    rec.interimResults = true; // mostra o texto enquanto a pessoa fala
    rec.continuous = false; // para sozinho quando a pessoa termina
    let finalText = "";
    let failed = false;
    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalText += r[0].transcript;
        else interim += r[0].transcript;
      }
      handlers.current.onText((finalText + interim).trim());
    };
    rec.onerror = (e) => {
      failed = true;
      const message = errorMessage(e.error);
      if (message) handlers.current.onError(message);
    };
    rec.onend = () => {
      current.current = null;
      setListening(false);
      if (!failed && finalText.trim()) handlers.current.onDone(finalText.trim());
    };
    current.current = rec;
    setListening(true);
    try {
      rec.start();
    } catch {
      current.current = null;
      setListening(false);
      handlers.current.onError("Não consegui abrir o microfone. Escreva abaixo.");
    }
  }, []);

  /** Tocar de novo no microfone: termina e usa o que já ouviu. */
  const stop = useCallback(() => current.current?.stop(), []);

  return { supported, listening, start, stop };
}
