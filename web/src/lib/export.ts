// "Baixar meus dados": monta uma planilha CSV com todo o histórico da pessoa.
// Separador ";" e vírgula nos centavos, para o Excel em português abrir certinho (e o Google Planilhas também).
import { categoryName } from "@/lib/categories";
import type { GoalEntry, Transaction } from "@/lib/db";
import { isoDate } from "@/lib/money";

type Row = { day: string; type: string; category: string; description: string; cents: number };

/**
 * Deixa um campo seguro para a planilha: aspas quando precisa, e um apóstrofo na frente de textos que
 * começam com = + - @ (senão o Excel poderia tratar a descrição como fórmula: "injeção de CSV").
 */
export function csvField(value: string): string {
  let v = value.replace(/\r?\n/g, " ");
  if (/^[=+\-@\t]/.test(v)) v = "'" + v;
  return /[;"]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

const money = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");
const brDate = (iso: string) => iso.split("-").reverse().join("/");

export function buildCsv(transactions: Transaction[], entries: GoalEntry[]): string {
  const rows: Row[] = [
    ...transactions.map((t) => ({
      day: isoDate(t.occurredOn),
      type: t.kind === "income" ? "Ganho" : "Gasto",
      category: categoryName(t.category),
      description: t.description ?? "",
      cents: t.kind === "income" ? t.amountCents : -t.amountCents,
    })),
    // Guardar numa meta tira dinheiro do que está livre (negativo); tirar da meta devolve (positivo)
    ...entries.map((e) => ({
      day: isoDate(e.occurredOn),
      type: e.amountCents > 0 ? "Guardado na meta" : "Tirado da meta",
      category: e.goalName,
      description: "",
      cents: -e.amountCents,
    })),
  ].sort((a, b) => b.day.localeCompare(a.day));

  const lines = [
    "Data;Tipo;Categoria ou meta;Descrição;Valor (R$)",
    ...rows.map((r) => [brDate(r.day), r.type, csvField(r.category), csvField(r.description), money(r.cents)].join(";")),
  ];
  // ﻿ no começo avisa o Excel que o arquivo é UTF-8 (senão os acentos saem errados)
  return "﻿" + lines.join("\r\n") + "\r\n";
}
