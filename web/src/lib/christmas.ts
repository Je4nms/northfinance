// Tema de Natal: de 1º de dezembro até 6 de janeiro.
// Tudo liga e desliga sozinho por esta data: não precisa remover nada depois.
// A mesma regra está no script do <head> (app/layout.tsx), que decide antes de desenhar a tela.
// Datas são "dia sem hora", em UTC, como no resto do app.

const DAY = 86_400_000;

export type ChristmasMessage = {
  /** Identifica a mensagem: quem fecha no X não vê de novo a mesma (vê a próxima fase). */
  key: string;
  chip: string;
  text: string;
  button?: { label: string; href: string };
};

/** Se hoje é época de Natal, devolve a mensagem da capa; senão, null. */
export function christmasOf(today: Date): ChristmasMessage | null {
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth();
  const d = today.getUTCDate();

  if (m === 0 && d <= 6) {
    return { key: `ano-${y}`, chip: `Feliz ${y}`, text: "Comece o ano sabendo para onde vai seu dinheiro.", button: { label: "Definir limite de janeiro", href: "/#limite" } };
  }
  if (m !== 11) return null;

  if (d === 31) {
    return { key: `ano-${y + 1}`, chip: `Feliz ${y + 1}`, text: "Comece o ano sabendo para onde vai seu dinheiro.", button: { label: "Definir limite de janeiro", href: "/#limite" } };
  }
  if (d === 25) {
    return { key: `natal-${y}`, chip: "Hoje é Natal", text: "Aproveite o dia com quem você ama. 🤍" };
  }
  if (d > 25) {
    const left = Math.round((Date.UTC(y + 1, 0, 1) - today.getTime()) / DAY);
    return { key: `fim-${y}`, chip: `${faltam(left)} para ${y + 1}`, text: "Que tal separar um valor para começar o ano no azul?", button: { label: "Criar uma meta", href: "/metas" } };
  }
  const left = 25 - d;
  return { key: `antes-${y}`, chip: `Boas festas · ${faltam(left).toLowerCase()}`, text: "Que tal separar um valor para os presentes?", button: { label: "Criar meta de presentes", href: "/metas" } };
}

const faltam = (n: number) => (n === 1 ? "Falta 1 dia" : `Faltam ${n} dias`);
