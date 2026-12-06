// Assistente de IA do NorthFinance (Claude Sonnet 5.5, da Anthropic).
// A IA não recebe o extrato inteiro: ela usa 3 ferramentas, e cada ferramenta consulta o banco
// só com os dados da própria pessoa (o e-mail vem do login, nunca da IA).
// Nunca é enviado à IA: e-mail, nome ou foto. Só números, categorias, descrições e datas.
import Anthropic from "@anthropic-ai/sdk";

import { categoryName, EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "@/lib/categories";
import * as db from "@/lib/db";
import { isoDate, toBRL } from "@/lib/money";

const MODEL = "claude-sonnet-5-5";
export const AI_DAILY_LIMIT = 20; // perguntas por pessoa por dia
const MAX_TURNS = 5; // no máximo 5 idas e voltas com as ferramentas por pergunta
const DAY = 86_400_000;
const ALL_CATEGORIES = [...new Set([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES])];

// --- As 3 ferramentas ---

const period = {
  start_date: { type: "string", description: "Primeiro dia do período, no formato AAAA-MM-DD" },
  end_date: { type: "string", description: "Último dia do período (incluído), no formato AAAA-MM-DD" },
} as const;

/** As ferramentas, com a lista de categorias da pessoa (as do app e as que ela criou). */
const buildTools = (categories: string[]): Anthropic.Beta.BetaTool[] => [
  {
    name: "totais_do_periodo",
    description:
      "Soma de ganhos, gastos e dinheiro guardado nas Metas num período, e quanto sobrou " +
      "(ganhos - gastos - guardado). Use para perguntas como 'quanto gastei este mês?' ou 'quanto sobrou em outubro?'.",
    input_schema: { type: "object", properties: { ...period }, required: ["start_date", "end_date"], additionalProperties: false },
    eager_input_streaming: true,
  },
  {
    name: "gastos_por_categoria",
    description: "Quanto foi gasto em cada categoria num período, da maior para a menor. Use para 'em que eu mais gastei?'.",
    input_schema: { type: "object", properties: { ...period }, required: ["start_date", "end_date"], additionalProperties: false },
    eager_input_streaming: true,
  },
  {
    name: "buscar_lancamentos",
    description:
      "Procura lançamentos num período, por texto da descrição (ex.: 'uber', 'ifood'), por categoria e/ou por tipo. " +
      "Devolve a quantidade, a soma e até 30 lançamentos (os mais recentes).",
    input_schema: {
      type: "object",
      properties: {
        ...period,
        texto: { type: "string", description: "Parte da descrição, sem diferenciar maiúsculas. Opcional." },
        categoria: { type: "string", enum: categories.map(categoryName), description: "Opcional." },
        tipo: { type: "string", enum: ["gasto", "ganho"], description: "Opcional." },
      },
      required: ["start_date", "end_date"],
      additionalProperties: false,
    },
    eager_input_streaming: true,
  },
];

/** Confere a entrada da ferramenta (a IA pode errar o formato). Devolve o período ou uma mensagem de erro. */
function readPeriod(input: unknown): { start: Date; end: Date } | string {
  const i = input as { start_date?: unknown; end_date?: unknown };
  const parse = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(v + "T00:00:00Z") : null);
  const start = parse(i?.start_date), last = parse(i?.end_date);
  if (!start || !last || isNaN(start.getTime()) || isNaN(last.getTime())) return "Datas inválidas: use AAAA-MM-DD.";
  if (last < start) return "A data final vem antes da inicial.";
  if (last.getTime() - start.getTime() > 3 * 366 * DAY) return "Período longo demais: use no máximo 3 anos.";
  return { start, end: new Date(last.getTime() + DAY) };
}

async function runTool(email: string, name: string, input: unknown, categories: string[]): Promise<{ content: string; isError?: boolean }> {
  const p = readPeriod(input);
  if (typeof p === "string") return { content: p, isError: true };

  if (name === "totais_do_periodo") {
    const [totals, saved] = await Promise.all([db.monthTotals(email, p.start, p.end), db.savedBetween(email, p.start, p.end)]);
    return {
      content: JSON.stringify({
        ganhos: toBRL(totals.income),
        gastos: toBRL(totals.expense),
        guardado_nas_metas: toBRL(saved),
        sobrou: toBRL(totals.income - totals.expense - saved),
      }),
    };
  }

  if (name === "gastos_por_categoria") {
    const rows = await db.expensesByCategory(email, p.start, p.end);
    return { content: JSON.stringify(rows.map((r) => ({ categoria: categoryName(r.category), total: toBRL(r.totalCents) }))) };
  }

  if (name === "buscar_lancamentos") {
    const i = input as { texto?: unknown; categoria?: unknown; tipo?: unknown };
    const text = typeof i.texto === "string" ? i.texto.trim().slice(0, 50) : undefined;
    const category = typeof i.categoria === "string" ? categories.find((c) => categoryName(c) === i.categoria) : undefined;
    if (typeof i.categoria === "string" && !category) return { content: "Categoria desconhecida.", isError: true };
    const kind = i.tipo === "gasto" ? "expense" : i.tipo === "ganho" ? "income" : undefined;
    const found = await db.searchTransactions(email, { start: p.start, end: p.end, text, category, kind, limit: 30 });
    return {
      content: JSON.stringify({
        quantidade: found.total,
        soma: toBRL(found.sumCents),
        lancamentos: found.rows.map((t) => ({
          data: isoDate(t.occurredOn),
          tipo: t.kind === "income" ? "ganho" : "gasto",
          valor: toBRL(t.amountCents),
          categoria: categoryName(t.category),
          descricao: t.description ?? "",
        })),
      }),
    };
  }

  return { content: `Ferramenta desconhecida: ${name}`, isError: true };
}

// --- As regras do assistente ---

// No fim da resposta a IA escreve as sugestões depois desta marca; o app tira ela do texto
const SUGGESTIONS = "<<sugestoes>>";

function systemPrompt(today: Date, categories: string[]): string {
  const weekday = today.toLocaleDateString("pt-BR", { weekday: "long", timeZone: "UTC" });
  return `Você é o assistente do NorthFinance, um app de finanças pessoais simples. A pessoa anota os ganhos e gastos dela no app e te pergunta sobre eles.

Hoje é ${isoDate(today)} (${weekday}). "Este mês" vai do dia 1 até hoje.

Como responder:
- Em português do Brasil, de forma curta e simples: no máximo 3 frases, ou uma lista curta com "-". Sem títulos e sem emojis.
- Não escreva nada antes de usar as ferramentas: consulte primeiro e depois responda.
- Valores sempre como R$ 1.234,56. Marque os valores assim, para o app colorir: {-R$ 245,90} para gastos e {+R$ 2.500,00} para ganhos, economia ou dinheiro guardado. Use **negrito** só para destacar nomes ou quantidades.
- Use sempre as ferramentas para conseguir os números. Nunca invente valores, datas ou lançamentos.
- Se a ferramenta não encontrar nada, diga com clareza que não encontrou (ex.: "Não achei nenhum gasto com viagem em outubro.").
- O dinheiro anotado nas Metas não é gasto: é dinheiro que a pessoa guardou no banco dela.
- Categorias da pessoa: ${categories.map(categoryName).join(", ")}.

Limites:
- Você só consulta. Não consegue criar, editar nem apagar lançamentos; se pedirem, explique que isso é feito pelo próprio app (aba Anotar ou Extrato).
- Não recomende investimentos, produtos ou bancos específicos. Pode explicar conceitos de educação financeira de forma geral.
- Fale só das finanças da pessoa e de educação financeira. Para outros assuntos, diga com gentileza que só ajuda com as finanças no NorthFinance.

No fim de toda resposta, escreva numa linha separada ${SUGGESTIONS} seguido de 2 perguntas curtas (até 6 palavras cada) que a pessoa provavelmente faria em seguida, separadas por "|". Exemplo:
${SUGGESTIONS}E no mês passado?|Quais foram os maiores?`;
}

// --- A conversa ---

export type ChatTurn = { role: "user" | "assistant"; text: string };

/** O que vai para a tela, aos poucos: o texto, o que a IA está consultando e as sugestões do fim. */
export type ChatEvent =
  | { t: "text"; text: string }
  | { t: "status"; text: string } // também apaga o texto que veio antes de consultar ("Vou conferir...")
  | { t: "suggestions"; items: string[] };

const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** "Consultando seus gastos de novembro...": o que a pessoa vê enquanto a ferramenta roda. */
function statusFor(name: string, input: unknown): string {
  const p = readPeriod(input);
  const when = typeof p === "string" ? ""
    : p.start.getUTCMonth() === new Date(p.end.getTime() - DAY).getUTCMonth() && p.start.getUTCFullYear() === new Date(p.end.getTime() - DAY).getUTCFullYear()
      ? ` de ${MONTHS[p.start.getUTCMonth()]}`
      : " do período";
  const i = input as { texto?: unknown; categoria?: unknown };
  if (name === "gastos_por_categoria") return `Separando seus gastos${when} por categoria...`;
  if (name === "buscar_lancamentos" && typeof i?.texto === "string" && i.texto.trim()) return `Procurando lançamentos de "${i.texto.trim().slice(0, 30)}"${when}...`;
  if (name === "buscar_lancamentos" && typeof i?.categoria === "string") return `Procurando gastos com ${i.categoria}${when}...`;
  if (name === "buscar_lancamentos") return `Procurando seus lançamentos${when}...`;
  return `Somando seus ganhos e gastos${when}...`;
}

/**
 * Separa o texto das sugestões enquanto ele chega: manda para a tela só o que vem antes da marca
 * (e segura um pedaço que ainda pode virar a marca). No fim, devolve as sugestões.
 */
function suggestionFilter(onText: (text: string) => void) {
  let full = "";
  let sent = 0;
  return {
    push(delta: string) {
      full += delta;
      const marker = full.indexOf(SUGGESTIONS);
      let safe = marker >= 0 ? marker : full.length;
      if (marker < 0) {
        for (let k = Math.min(SUGGESTIONS.length - 1, full.length); k > 0; k--) {
          if (SUGGESTIONS.startsWith(full.slice(-k))) { safe = full.length - k; break; }
        }
      }
      if (safe > sent) { onText(full.slice(sent, safe)); sent = safe; }
    },
    end(): string[] {
      const marker = full.indexOf(SUGGESTIONS);
      if (marker < 0) { if (full.length > sent) onText(full.slice(sent)); return []; }
      return full.slice(marker + SUGGESTIONS.length).split("|").map((x) => x.trim()).filter((x) => x && x.length <= 60).slice(0, 2);
    },
  };
}

/**
 * Responde a última pergunta, mandando os eventos para a tela aos poucos.
 * A IA pode chamar as ferramentas algumas vezes antes de responder.
 */
export async function answer(email: string, today: Date, history: ChatTurn[], emit: (event: ChatEvent) => void): Promise<void> {
  const client = new Anthropic();
  // As categorias do app e as que a pessoa criou (ex.: "Academia")
  const categories = [...ALL_CATEGORIES, ...(await db.listCustomCategories(email)).map((c) => c.category)];
  const tools = buildTools(categories);
  const messages: Anthropic.Beta.BetaMessageParam[] = history.map((t) => ({ role: t.role, content: t.text }));
  let wroteText = false;
  let jsonRetries = 0;

  for (let turn = 0; turn < MAX_TURNS; turn++) {
    const filter = suggestionFilter((text) => { wroteText = true; emit({ t: "text", text }); });
    const stream = client.beta.messages.stream({
      model: MODEL,
      max_tokens: 16000,
      // Se a IA recusar por segurança, a própria API tenta de novo com outro modelo
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low" }, // conversa curta: menos raciocínio, mais rápido e mais barato
      cache_control: { type: "ephemeral" },
      system: systemPrompt(today, categories),
      tools,
      messages,
    });
    stream.on("text", (delta) => filter.push(delta));

    let message: Anthropic.Beta.BetaMessage;
    try {
      message = await stream.finalMessage();
      jsonRetries = 0;
    } catch (err) {
      // Só repete quando a entrada de uma ferramenta veio quebrada; erros da API sobem
      if (err instanceof Anthropic.APIError || jsonRetries++ >= 2) throw err;
      continue;
    }

    if (message.stop_reason === "refusal") {
      emit({ t: "status", text: "" });
      emit({ t: "text", text: "Não consigo ajudar com essa pergunta. Pergunte sobre os seus ganhos e gastos." });
      return;
    }
    const toolUses = message.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");
    // Terminou de responder (ou parou por outro motivo, como max_tokens): não roda ferramenta pela metade
    if (message.stop_reason !== "tool_use" || toolUses.length === 0) {
      const items = filter.end();
      if (items.length) emit({ t: "suggestions", items });
      if (!wroteText) emit({ t: "text", text: "Não consegui responder essa. Tente perguntar de outro jeito." });
      return;
    }

    // Vai consultar: a tela troca o "Vou conferir..." pela etiqueta do que está sendo consultado
    wroteText = false;
    emit({ t: "status", text: statusFor(toolUses[0].name, toolUses[0].input) });
    messages.push({ role: "assistant", content: message.content });
    const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
    for (const use of toolUses) {
      const result = await runTool(email, use.name, use.input, categories);
      results.push({ type: "tool_result", tool_use_id: use.id, content: result.content, ...(result.isError ? { is_error: true } : {}) });
    }
    messages.push({ role: "user", content: results });
  }
  emit({ t: "status", text: "" });
  emit({ t: "text", text: "Não consegui terminar essa resposta. Tente perguntar de um jeito mais simples." });
}
