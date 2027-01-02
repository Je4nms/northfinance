// Logs seguros: registra só o tipo do erro e o código HTTP, nunca a mensagem completa
// (ela pode trazer o texto que a pessoa digitou, e-mail ou endereço de notificação).
export function safeError(err: unknown): string {
  if (err instanceof Error) {
    const status = (err as { status?: unknown; statusCode?: unknown }).status ?? (err as { statusCode?: unknown }).statusCode;
    return typeof status === "number" ? `${err.name} (${status})` : err.name;
  }
  return typeof err;
}
