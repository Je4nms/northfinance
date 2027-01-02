// Só os serviços de notificação de verdade: sem isso, alguém poderia cadastrar o endereço de um site
// qualquer e o servidor do app mandaria um aviso para lá todo dia.
const PUSH_HOSTS = ["fcm.googleapis.com", "updates.push.services.mozilla.com", "web.push.apple.com"];
export function isPushService(endpoint: string): boolean {
  try {
    const url = new URL(endpoint);
    if (url.protocol !== "https:" || url.port !== "" || url.username || url.password) return false;
    // Microsoft (Edge) usa vários servidores com nomes como wns2-par02p.notify.windows.com
    return PUSH_HOSTS.includes(url.hostname) || url.hostname.endsWith(".notify.windows.com");
  } catch {
    return false;
  }
}
