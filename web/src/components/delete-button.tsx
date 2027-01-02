"use client";
// Botão de apagar do "Editar lançamento": no mesmo toque vira "Apagando..." e trava,
// para a pessoa ver na hora que funcionou (e não tocar duas vezes). Regra do 0,1 segundo.
import { Trash2 } from "lucide-react";
import { useFormStatus } from "react-dom";

export function DeleteButton({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-line py-3.5 font-semibold text-expense disabled:opacity-60">
      <Trash2 size={18} /> {pending ? "Apagando..." : children}
    </button>
  );
}
