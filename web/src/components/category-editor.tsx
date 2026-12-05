"use client";
// Criar ou editar uma categoria da pessoa: nome e ícone (desenhos, sem emoji na tela).
// Usada no Anotar ("+ Nova") e no Menu ("Suas categorias").
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";

import { createCategory, deleteCategory, updateCategory } from "@/app/actions";
import { CategoryIcon, CUSTOM_ICON_DRAWINGS } from "@/components/category-icon";
import { Sheet } from "@/components/sheet";
import { categoryColor, customCategory, CUSTOM_ICONS, MAX_CATEGORY_NAME, MAX_CUSTOM_CATEGORIES, type CustomCategory } from "@/lib/categories";

type Kind = "expense" | "income";

/** Janela de criar (sem `editing`) ou de editar uma categoria. `onSaved` recebe o texto da categoria (ex.: "🏋️ Academia"). */
export function CategoryEditor({ kind: startKind, editing, chooseKind, onSaved, onClose }: {
  kind: Kind; editing?: CustomCategory; chooseKind?: boolean;
  onSaved: (category: string, kind: Kind) => void; onClose: () => void;
}) {
  const [kind, setKind] = useState<Kind>(editing?.kind ?? startKind);
  const [name, setName] = useState(editing?.name ?? "");
  const [icon, setIcon] = useState<string>(editing?.icon ?? CUSTOM_ICONS[0]);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const preview = customCategory(icon, name.trim() || "Nova");

  function save() {
    start(async () => {
      const result = editing ? await updateCategory(editing.id, name, icon) : await createCategory(kind, name, icon);
      if (result.category) onSaved(result.category, kind);
      else setError(result.error ?? "Não deu para salvar. Tente de novo.");
    });
  }

  return (
    <Sheet title={editing ? "Editar categoria" : kind === "income" ? "Nova categoria de ganho" : "Nova categoria de gasto"} onClose={() => !pending && onClose()}>
      <form className="space-y-4 pb-1" onSubmit={(e) => { e.preventDefault(); save(); }}>
        {chooseKind && !editing && (
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Tipo da categoria">
            {([["expense", "De gasto"], ["income", "De ganho"]] as const).map(([value, label]) => (
              <button key={value} type="button" aria-pressed={kind === value} onClick={() => setKind(value)}
                className={`rounded-xl border py-2 font-semibold ${kind === value ? "border-primary bg-primary/15" : "border-line text-muted"}`}>
                {label}
              </button>
            ))}
          </div>
        )}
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
              const Icon = CUSTOM_ICON_DRAWINGS.get(emoji)!;
              const on = icon === emoji;
              const color = categoryColor(customCategory(emoji, name.trim() || "Nova"));
              return (
                <button key={emoji} type="button" aria-pressed={on} aria-label={`Ícone ${CUSTOM_ICONS.indexOf(emoji) + 1}`} onClick={() => setIcon(emoji)}
                  className={`flex aspect-square items-center justify-center rounded-xl border transition-colors ${on ? "border-primary bg-primary/15" : "border-line"}`}>
                  <Icon size={20} strokeWidth={2.2} style={on ? { color } : undefined} className={on ? "" : "text-muted"} />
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
      </form>
    </Sheet>
  );
}

/** Seção do Menu: as categorias que a pessoa criou, para renomear, trocar o ícone ou apagar. */
export function CategoriesPanel({ categories }: { categories: CustomCategory[] }) {
  const [editing, setEditing] = useState<CustomCategory | "new" | null>(null);
  const [removing, setRemoving] = useState<number | null>(null);
  const [pending, start] = useTransition();
  const full = categories.length >= MAX_CUSTOM_CATEGORIES;

  return (
    <div className="space-y-3">
      {categories.length === 0 ? (
        <p className="text-sm text-muted">Crie categorias suas, como &ldquo;Academia&rdquo; ou &ldquo;Farmácia&rdquo;. Elas aparecem no Anotar junto com as do app.</p>
      ) : (
        <ul className="divide-y divide-line">
          {categories.map((c) => (
            <li key={c.id} className="py-2.5">
              <div className="flex items-center gap-3">
                <CategoryIcon category={c.category} size={38} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{c.name}</p>
                  <p className="text-sm text-muted">{c.kind === "income" ? "Ganho" : "Gasto"}</p>
                </div>
                <button type="button" onClick={() => setEditing(c)} aria-label={`Editar a categoria ${c.name}`}
                  className="flex h-10 w-10 items-center justify-center rounded-full text-muted hover:text-fg"><Pencil size={17} /></button>
                <button type="button" onClick={() => setRemoving(c.id)} aria-label={`Apagar a categoria ${c.name}`}
                  className="flex h-10 w-10 items-center justify-center rounded-full text-muted hover:text-expense"><Trash2 size={17} /></button>
              </div>
              {removing === c.id && (
                <div className="nf-fade-in mt-2 rounded-2xl bg-bg p-3 text-sm">
                  <p>Apagar <b>{c.name}</b>? Os lançamentos dela vão para <b>Outros</b>, nada se perde.</p>
                  <div className="mt-2 flex gap-2">
                    <button type="button" disabled={pending} onClick={() => setRemoving(null)} className="flex-1 rounded-xl py-2 font-semibold text-muted">Cancelar</button>
                    <button type="button" disabled={pending} onClick={() => start(async () => { await deleteCategory(c.id); setRemoving(null); })}
                      className="flex-1 rounded-xl bg-expense py-2 font-semibold text-white disabled:opacity-60">{pending ? "Apagando..." : "Apagar"}</button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {full ? (
        <p className="text-sm text-muted">Você chegou ao limite de {MAX_CUSTOM_CATEGORIES} categorias. Apague uma para criar outra.</p>
      ) : (
        <button type="button" onClick={() => setEditing("new")}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-line py-3 font-semibold">
          <Plus size={18} /> Criar categoria
        </button>
      )}
      {editing && (
        <CategoryEditor kind="expense" chooseKind editing={editing === "new" ? undefined : editing}
          onSaved={() => setEditing(null)} onClose={() => setEditing(null)} />
      )}
    </div>
  );
}

/** Pílula "+ Nova" no fim das categorias do Anotar. */
export function NewCategoryChip({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}
      className="flex items-center gap-1.5 rounded-full border border-dashed border-primary px-3.5 py-2 font-semibold text-primary">
      <Plus size={16} /> Nova
    </button>
  );
}

