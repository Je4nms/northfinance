"use client";
// Janela "Escolha a categoria": quadrados grandes, fáceis de tocar.
// Em cima as mais usadas, depois todas as do app, e embaixo as da pessoa (com "+ Nova" e "Editar").
// Tocou numa categoria, a janela fecha e o campo do Anotar mostra a escolhida.
import { Check, Pencil, Plus } from "lucide-react";
import { useState } from "react";

import { CategoryEditor } from "@/components/category-editor";
import { CategoryIcon } from "@/components/category-icon";
import { Sheet } from "@/components/sheet";
import { categoryName, MAX_CUSTOM_CATEGORIES, OTHERS, type CustomCategory } from "@/lib/categories";

type Kind = "expense" | "income";

export function CategoryPicker({ kind, builtIn, favorites, mine, created, total, selected, canCreate, onPick, onCreated, onChanged, onClose }: {
  kind: Kind;
  builtIn: string[]; // as do app, sem "Outros"
  favorites?: string[]; // as mais usadas (só nos gastos)
  mine: CustomCategory[]; // as que a pessoa criou, deste tipo
  created: string[]; // criadas agora há pouco (ainda sem id, até a tela atualizar)
  total: number; // quantas a pessoa tem, de gasto e de ganho (o limite é por pessoa)
  selected: string;
  canCreate?: boolean;
  onPick: (category: string) => void;
  onCreated: (category: string) => void;
  onChanged: (from: string, to: string | null) => void; // renomeou (to) ou apagou (null)
  onClose: () => void;
}) {
  const [editing, setEditing] = useState(false); // mostrando o lápis nas categorias da pessoa
  const [editor, setEditor] = useState<CustomCategory | "new" | null>(null);

  // Enquanto cria ou edita, mostra só a janela do editor (uma janela de cada vez)
  if (editor) {
    return (
      <CategoryEditor kind={kind} editing={editor === "new" ? undefined : editor}
        onSaved={(category) => {
          if (editor === "new") return onCreated(category);
          onChanged(editor.category, category);
          setEditor(null);
        }}
        onDeleted={editor === "new" ? undefined : () => { onChanged(editor.category, null); setEditor(null); }}
        onClose={() => setEditor(null)} />
    );
  }

  const top = kind === "expense" && favorites?.length ? favorites.filter((c) => builtIn.includes(c)) : [];
  const rest = [...builtIn.filter((c) => !top.includes(c)), OTHERS];
  const own = [
    ...mine.map((c) => ({ category: c.category, custom: c as CustomCategory | null })),
    ...created.filter((c) => !mine.some((m) => m.category === c)).map((c) => ({ category: c, custom: null })),
  ];
  const full = total >= MAX_CUSTOM_CATEGORIES;

  const tile = (category: string, custom: CustomCategory | null = null) => {
    const on = selected === category;
    const edit = editing && custom;
    return (
      <button key={category} type="button" aria-pressed={on}
        aria-label={edit ? `Editar a categoria ${categoryName(category)}` : categoryName(category)}
        onClick={() => (edit ? setEditor(custom) : onPick(category))}
        className={`relative flex flex-col items-center gap-1.5 rounded-2xl px-1 py-2.5 text-center text-sm transition-colors ${
          on ? "bg-primary/15 font-semibold ring-2 ring-primary" : "bg-card"
        }`}>
        <CategoryIcon category={category} size={44} />
        <span className="line-clamp-2 leading-tight">{categoryName(category)}</span>
        {on && !edit && <Check size={16} strokeWidth={3} className="absolute top-1.5 right-1.5 text-primary" />}
        {edit && <span className="absolute top-1 right-1 flex h-6 w-6 items-center justify-center rounded-full bg-bg text-primary shadow"><Pencil size={13} /></span>}
      </button>
    );
  };

  return (
    <Sheet title="Escolha a categoria" onClose={onClose}>
      <div className="-mx-1 max-h-[72dvh] overflow-y-auto px-1 pb-1">
        {top.length > 0 && (
          <>
            <h3 className="mt-1 mb-2 text-xs font-bold tracking-wide text-muted uppercase">Mais usadas</h3>
            <div className="grid grid-cols-3 gap-2">{top.map((c) => tile(c))}</div>
          </>
        )}
        <h3 className="mt-4 mb-2 text-xs font-bold tracking-wide text-muted uppercase">{top.length > 0 ? "Todas" : "Categorias"}</h3>
        <div className="grid grid-cols-3 gap-2">{rest.map((c) => tile(c))}</div>

        {(canCreate || own.length > 0) && (
          <>
            <div className="mt-4 mb-2 flex items-center justify-between">
              <h3 className="text-xs font-bold tracking-wide text-muted uppercase">Suas categorias</h3>
              {own.some((o) => o.custom) && (
                <button type="button" onClick={() => setEditing(!editing)} className="flex items-center gap-1 text-sm font-semibold text-primary">
                  {editing ? <><Check size={15} /> Pronto</> : <><Pencil size={14} /> Editar</>}
                </button>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {own.map((o) => tile(o.category, o.custom))}
              {canCreate && !full && !editing && (
                <button type="button" onClick={() => setEditor("new")}
                  className="flex flex-col items-center gap-1.5 rounded-2xl border-2 border-dashed border-primary/60 px-1 py-2.5 text-sm font-semibold text-primary">
                  <span className="flex h-11 w-11 items-center justify-center"><Plus size={24} /></span>
                  Nova
                </button>
              )}
            </div>
            {editing && <p className="mt-2 text-sm text-muted">Toque numa categoria sua para mudar o nome, o ícone ou apagar.</p>}
            {full && !editing && <p className="mt-2 text-sm text-muted">Você chegou ao limite de {MAX_CUSTOM_CATEGORIES} categorias. Apague uma para criar outra.</p>}
            {own.length === 0 && canCreate && <p className="mt-2 text-sm text-muted">Crie as suas, como &ldquo;Academia&rdquo; ou &ldquo;Farmácia&rdquo;.</p>}
          </>
        )}
      </div>
    </Sheet>
  );
}
