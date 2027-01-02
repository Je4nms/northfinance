// Mostra a barra "Desfazer" quando algo acabou de ser apagado (em qualquer tela do app)
import { readUndo } from "@/app/actions";
import { UndoBar } from "@/components/undo-bar";

export async function UndoSlot() {
  const rows = await readUndo();
  if (!rows) return null;
  const purchase = rows.length > 1 && rows[0].group;
  const label = purchase ? `Compra apagada (${rows.length} parcelas)` : "Lançamento apagado";
  // A key muda a cada exclusão, então a barra reaparece mesmo se já havia uma
  return <UndoBar key={`${rows.length}-${rows[0].occurredOn}-${rows[0].amountCents}`} label={label} />;
}
