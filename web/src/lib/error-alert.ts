// Alerta de erro no celular do dono do app: quando algo quebra no servidor, manda uma notificação
// para os aparelhos do e-mail em NF_ADMIN_EMAIL (variável da Vercel). Sem dado pessoal de ninguém:
// só a tela, o tipo do erro e o código "digest", que é o mesmo dos registros da Vercel.
// No máximo 1 aviso por hora em cada servidor, para não virar spam quando o mesmo erro se repete.
import * as db from "@/lib/db";
import { pushConfigured, pushTo } from "@/lib/push";
import { safeError } from "@/lib/log";

const INTERVAL_MS = 60 * 60 * 1000;
let lastSent = 0;

export type ErrorInfo = { screen: string; name: string; digest?: string };

export async function alertAdmin(info: ErrorInfo): Promise<boolean> {
  const admin = process.env.NF_ADMIN_EMAIL?.trim().toLowerCase();
  if (!admin || !pushConfigured()) return false;
  const now = Date.now();
  if (now - lastSent < INTERVAL_MS) return false;
  lastSent = now; // marca antes de enviar: dois erros juntos não mandam dois avisos
  try {
    const subscriptions = await db.pushSubscriptions(admin);
    if (subscriptions.length === 0) return false;
    const { sent } = await pushTo(subscriptions, {
      title: "Erro no NorthFinance",
      body: `Tela ${info.screen} · ${info.name}${info.digest ? ` · código ${info.digest}` : ""}`,
      url: "/",
    });
    return sent > 0;
  } catch (err) {
    // O alerta nunca pode derrubar nada: se falhar, só fica no registro
    console.error("alerta-erro:", safeError(err));
    return false;
  }
}
