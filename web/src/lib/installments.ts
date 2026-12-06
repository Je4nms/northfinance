// Compras parceladas: a conta das parcelas (valores e datas). Usada no servidor (ao salvar)
// e na tela (para mostrar "10x de R$ 200,00" enquanto a pessoa digita).

export const MIN_INSTALLMENTS = 2;
export const MAX_INSTALLMENTS = 24;

/**
 * Valor de cada parcela, em centavos.
 * "total": divide o total; os centavos que sobram vão na 1ª (R$ 100 em 3x = 33,34 + 33,33 + 33,33).
 * "parcela": todas iguais ao valor digitado (com juros, é o que vem escrito na fatura).
 */
export function installmentAmounts(cents: number, times: number, mode: "total" | "parcela"): number[] {
  if (mode === "parcela") return Array.from({ length: times }, () => cents);
  const base = Math.floor(cents / times);
  return Array.from({ length: times }, (_, i) => (i === 0 ? base + (cents - base * times) : base));
}

/**
 * Data de cada parcela: no mesmo dia da compra, mês a mês (no dia 31 de um mês de 30 dias, vai para o dia 30).
 * A 1ª cai no mês da compra ou no mês seguinte (como a maioria dos cartões).
 */
export function installmentDates(purchase: Date, times: number, firstNextMonth: boolean): Date[] {
  const y = purchase.getUTCFullYear(), m = purchase.getUTCMonth(), d = purchase.getUTCDate();
  return Array.from({ length: times }, (_, i) => {
    const month = m + i + (firstNextMonth ? 1 : 0);
    const lastDay = new Date(Date.UTC(y, month + 1, 0)).getUTCDate();
    return new Date(Date.UTC(y, month, Math.min(d, lastDay)));
  });
}

/** "TV (3/10)": o número da parcela fica na descrição, assim aparece no Extrato, na planilha e para a IA. */
export function installmentLabel(base: string, number: number, total: number): string {
  return `${base.slice(0, 90)} (${number}/${total})`;
}
