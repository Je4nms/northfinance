"use client";
// Campo de valor em reais: coloca o ponto do milhar enquanto a pessoa digita ("3500" vira "3.500")
// e aceita só números e uma vírgula (o ponto digitado vira vírgula). O cursor continua no lugar certo mesmo editando no meio.
import { formatTyping } from "@/lib/money";

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "inputMode"> & {
  onValueChange?: (formatted: string) => void;
};

export function MoneyInput({ onValueChange, onInput, ...props }: Props) {
  return (
    <input
      {...props}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      onInput={(e) => {
        const el = e.currentTarget;
        let caret = el.selectionStart ?? el.value.length;
        // Alguns teclados só têm o ponto: o ponto que a pessoa digitou vira vírgula ("45.90" é 45,90).
        // Os pontos de milhar quem coloca é o próprio campo, então nunca chegam por aqui.
        if ((e.nativeEvent as InputEvent).data === "." && el.value[caret - 1] === ".") {
          el.value = el.value.slice(0, caret - 1) + "," + el.value.slice(caret);
          el.setSelectionRange(caret, caret);
          caret = el.selectionStart ?? caret;
        }
        // Quantos números/vírgula havia antes do cursor: depois de formatar, o cursor volta para depois deles
        const kept = el.value.slice(0, caret).replace(/[^\d,]/g, "").length;
        const formatted = formatTyping(el.value);
        if (formatted !== el.value) {
          el.value = formatted;
          let pos = 0, seen = 0;
          while (pos < formatted.length && seen < kept) {
            if (/[\d,]/.test(formatted[pos])) seen++;
            pos++;
          }
          el.setSelectionRange(pos, pos);
        }
        onValueChange?.(formatted);
        onInput?.(e);
      }}
    />
  );
}
