// Ano novo: em janeiro, o Início abre com "Seu novo norte" e a retrospectiva do ano que passou.
// Liga e desliga sozinho pela data (dia sem hora, em UTC, como no resto do app).

/** Em janeiro devolve o ano que começou; no resto do ano, null. */
export function newYearOf(today: Date): number | null {
  return today.getUTCMonth() === 0 ? today.getUTCFullYear() : null;
}

export const MONTH_NAMES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
