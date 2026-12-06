"use client";
// Criar ou editar uma categoria da pessoa: nome e ícone (desenhos, sem emoji na tela).
// Abre pela janela "Escolha a categoria" do Anotar: "+ Nova" e "Editar" (renomear, trocar o ícone ou apagar).
import { Trash2 } from "lucide-react";
import { createElement, useState, useTransition } from "react";

import { createCategory, deleteCategory, updateCategory } from "@/app/actions";
import { CategoryIcon, CUSTOM_ICON_DRAWINGS } from "@/components/category-icon";
import { Sheet } from "@/components/sheet";
import { categoryColor, customCategory, CUSTOM_ICONS, MAX_CATEGORY_NAME, type CustomCategory } from "@/lib/categories";

type Kind = "expense" | "income";

/** Janela de criar (sem `editing`) ou de editar uma categoria. `onSaved` recebe o texto da categoria (ex.: "🏋️ Academia"). */
export function CategoryEditor({ kind, editing, onSaved, onDeleted, onClose }: {
  kind: Kind; editing?: CustomCategory;
  onSaved: (category: string) => void;
  onDeleted?: () => void; // só ao editar: apagar a categoria (o que estava nela vai para "Outros")
  onClose: () => void;
}) {
  const [removing, setRemoving] = useState(false);
  const [name, setName] = useState(editing?.name ?? "");
  const [icon, setIcon] = useState<string>(editing?.icon ?? CUSTOM_ICONS[0]);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const preview = customCategory(icon, name.trim() || "Nova");

  function save() {
    start(async () => {
      const result = editing ? await updateCategory(editing.id, name, icon) : await createCategory(kind, name, icon);
      if (result.category) onSaved(result.category);
      else setError(result.error ?? "Não deu para salvar. Tente de novo.");
    });
  }

  return (
    <Sheet title={editing ? "Editar categoria" : kind === "income" ? "Nova categoria de ganho" : "Nova categoria de gasto"} onClose={() => !pending && onClose()}>
      <form className="space-y-4 pb-1" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <div className="flex items-center gap-3">
          <CategoryIcon category={preview} size={48} />
          <label className="min-w-0 flex-1">
            <span className="text-sm text-muted">Nome</span>
            <input value={name} maxLength={MAX_CATEGORY_NAME} autoComplete="off" placeholder="Ex.: Academia" aria-label="Nome da categoria"
              onChange={(e) => { setName(e.target.value); setError(null); }}
              className="mt-1 w-full rounded-xl bg-card px-3.5 py-3 outline-none" />
          </label>
        </div>
        <fieldset>
          <legend className="mb-2 text-sm text-muted">Ícone</legend>
          <div className="grid grid-cols-6 gap-2">
            {CUSTOM_ICONS.map((emoji) => {
              const on = icon === emoji;
              const color = categoryColor(customCategory(emoji, name.trim() || "Nova"));
              return (
                <button key={emoji} type="button" aria-pressed={on} aria-label={`Ícone ${CUSTOM_ICONS.indexOf(emoji) + 1}`} onClick={() => setIcon(emoji)}
                  className={`flex aspect-square items-center justify-center rounded-xl border transition-colors ${on ? "border-primary bg-primary/15" : "border-line"}`}>
                  {createElement(CUSTOM_ICON_DRAWINGS.get(emoji)!, { size: 20, strokeWidth: 2.2, style: on ? { color } : undefined, className: on ? "" : "text-muted" })}
                </button>
              );
            })}
          </div>
        </fieldset>
        {error && <p role="alert" className="text-sm font-semibold text-expense">{error}</p>}
        <button disabled={pending || name.trim().length < 2}
          className="w-full rounded-2xl bg-primary py-4 text-lg font-bold text-white disabled:opacity-60">
          {pending ? "Salvando..." : editing ? "Salvar" : "Criar categoria"}
        </button>
        {editing && onDeleted && (removing ? (
          <div className="nf-fade-in rounded-2xl bg-card p-3.5 text-sm">
            <p>Apagar <b>{editing.name}</b>? Os lançamentos dela vão para <b>Outros</b>, nada se perde.</p>
            <div className="mt-2 flex gap-2">
              <button type="button" disabled={pending} onClick={() => setRemoving(false)} className="flex-1 rounded-xl py-2 font-semibold text-muted">Cancelar</button>
              <button type="button" disabled={pending} onClick={() => start(async () => { await deleteCategory(editing.id); onDeleted(); })}
                className="flex-1 rounded-xl bg-expense py-2 font-semibold text-white disabled:opacity-60">{pending ? "Apagando..." : "Apagar"}</button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setRemoving(true)} className="flex w-full items-center justify-center gap-2 py-2 font-semibold text-expense">
            <Trash2 size={16} /> Apagar categoria
          </button>
        ))}
      </form>
    </Sheet>
  );
}
