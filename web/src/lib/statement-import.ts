// Importar extrato: lê o arquivo que a pessoa baixou no app do banco (OFX ou CSV do Nubank)
// e transforma em lançamentos. Roda no navegador (o arquivo não sai do aparelho) e as regras
// de categoria também servem no servidor. Nada aqui fala com o banco de dados nem com a IA.
import type { Kind } from "@/lib/db";

export const MAX_IMPORT_ROWS = 500;
export const MAX_IMPORT_BYTES = 1024 * 1024; // 1 MB
export const MAX_DESCRIPTION = 60;

export type ImportRow = { date: string; amountCents: number; kind: Kind; description: string };

/** Lê o arquivo: tenta UTF-8 e, se não der, o formato antigo dos bancos (Windows-1252, comum em OFX). */
export function decodeFile(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

/** Descobre o formato e devolve os lançamentos (ou o motivo de não conseguir). */
export function parseStatement(text: string): { rows: ImportRow[] } | { error: string } {
  const head = text.slice(0, 600).toUpperCase();
  let rows: ImportRow[];
  if (head.includes("OFXHEADER") || head.includes("<OFX>")) rows = parseOFX(text);
  else {
    const csv = parseNubankCSV(text);
    if (!csv) return { error: "Não reconheci esse arquivo. Use o OFX do seu banco ou o CSV do Nubank." };
    rows = csv;
  }
  if (rows.length === 0) return { error: "Não encontrei lançamentos nesse arquivo." };
  if (rows.length > MAX_IMPORT_ROWS) return { error: `O arquivo tem ${rows.length} lançamentos. Importe no máximo ${MAX_IMPORT_ROWS} por vez (um mês ou dois).` };
  return { rows };
}

const tidy = (s: string) => s.replace(/&amp;/g, "&").replace(/\s+/g, " ").trim().slice(0, MAX_DESCRIPTION);

/** Valor do banco ("-45.90", "45,90", "1.234,56") em centavos, com sinal. */
function toCents(raw: string): number | null {
  let v = raw.trim().replace(/\s|R\$/g, "");
  if (/,\d{1,2}$/.test(v)) v = v.replace(/\./g, "").replace(",", ".");
  else v = v.replace(/,/g, "");
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}

function row(date: string | null, cents: number | null, description: string): ImportRow | null {
  if (!date || cents === null || cents === 0) return null;
  return { date, amountCents: Math.abs(cents), kind: cents < 0 ? "expense" : "income", description: tidy(description) || "Sem descrição" };
}

// --- OFX: blocos <STMTTRN> com DTPOSTED, TRNAMT e MEMO/NAME (vale para conta e cartão) ---
function parseOFX(text: string): ImportRow[] {
  const tag = (block: string, name: string) => block.match(new RegExp(`<${name}>([^<\\r\\n]*)`, "i"))?.[1]?.trim() ?? "";
  const out: ImportRow[] = [];
  for (const m of text.matchAll(/<STMTTRN>([\s\S]*?)(?=<\/STMTTRN>|<STMTTRN>|<\/BANKTRANLIST>)/gi)) {
    const block = m[1];
    const d = tag(block, "DTPOSTED").match(/^(\d{4})(\d{2})(\d{2})/);
    const memo = tag(block, "MEMO"), name = tag(block, "NAME");
    const description = memo && name && !memo.toLowerCase().includes(name.toLowerCase()) ? `${name} ${memo}` : memo || name;
    const r = row(d ? `${d[1]}-${d[2]}-${d[3]}` : null, toCents(tag(block, "TRNAMT")), description);
    if (r) out.push(r);
  }
  return out;
}

// --- CSV do Nubank ---
// Conta: Data,Valor,Identificador,Descrição (data dd/mm/aaaa; valor com sinal)
// Cartão: date,title,amount (data aaaa-mm-dd; valor positivo = compra, negativo = pagamento/estorno)
function parseNubankCSV(text: string): ImportRow[] | null {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return null;
  const header = splitCSV(lines[0]).map((h) => h.trim().toLowerCase());
  const at = (...names: string[]) => header.findIndex((h) => names.includes(h));
  const card = at("title") >= 0 && at("amount") >= 0 && at("date") >= 0;
  const account = at("valor") >= 0 && at("data") >= 0 && at("descrição", "descricao") >= 0;
  if (!card && !account) return null;
  const iDate = card ? at("date") : at("data");
  const iValue = card ? at("amount") : at("valor");
  const iDesc = card ? at("title") : at("descrição", "descricao");
  const out: ImportRow[] = [];
  for (const line of lines.slice(1)) {
    const cols = splitCSV(line);
    const rawDate = cols[iDate]?.trim() ?? "";
    const br = rawDate.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    const iso = rawDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
    const date = br ? `${br[3]}-${br[2]}-${br[1]}` : iso ? `${iso[1]}-${iso[2]}-${iso[3]}` : null;
    let cents = toCents(cols[iValue] ?? "");
    if (card && cents !== null) cents = -cents; // no cartão, positivo é gasto
    const r = row(date, cents, cols[iDesc] ?? "");
    if (r) out.push(r);
  }
  return out;
}

function splitCSV(line: string): string[] {
  const out: string[] = [];
  let cur = "", quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

// --- Categoria automática por palavras conhecidas (o que a pessoa já usou antes vem primeiro, no servidor) ---
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const EXPENSE_WORDS: [string, string[]][] = [
  ["📺 Assinaturas", ["netflix", "spotify", "disney", "hbo", "max.com", "prime video", "amazon prime", "youtube", "apple.com", "google one", "deezer", "globoplay", "crunchyroll"]],
  ["🍔 Comida fora", ["ifood", "restaurant", "restaurante", "lanchonete", "padaria", "pizzaria", "pizza", "burger", "mcdonald", "bk ", "subway", "cafeteria", "starbucks", "rappi", "ze delivery", "acai", "sorveteria", "churrascaria"]],
  ["🛒 Mercado", ["supermerc", "mercado", "atacad", "assai", "carrefour", "pao de acucar", "hortifruti", "sacolao", "extra hiper", "dia brasil", "quitanda", "mercearia"]],
  ["⛽ Gasolina", ["posto", "shell", "ipiranga", "petrobras", "br mania", "combustiv", "auto posto"]],
  ["🚌 Transporte", ["uber", "99app", "99 pop", "99*", "cabify", "metro", "onibus", "bilhete unico", "sptrans", "estacionamento", "pedagio", "sem parar", "conectcar", "veloe"]],
  ["💡 Contas", ["enel", "light s", "sabesp", "copel", "cemig", "coelba", "celpe", "energia", "saneamento", "agua e esgoto", "claro", "vivo", "tim ", "oi fibra", "internet", "telefonica", "gas natural", "comgas"]],
  ["🏠 Casa", ["aluguel", "condominio", "iptu", "leroy", "telhanorte", "c&c", "moveis", "tok&stok"]],
  ["💊 Saúde", ["farmacia", "drogaria", "drogasil", "droga raia", "raia", "pague menos", "panvel", "hospital", "clinica", "laboratorio", "odonto", "unimed", "amil", "hapvida"]],
  ["🎓 Educação", ["escola", "colegio", "faculdade", "universidade", "curso", "udemy", "alura", "livraria"]],
  ["🎮 Lazer", ["cinema", "cinemark", "ingresso", "sympla", "steam", "playstation", "xbox", "nintendo", "parque", "show"]],
  ["🐾 Pets", ["petz", "cobasi", "pet shop", "petshop", "veterin"]],
  ["🛍️ Compras", ["mercado livre", "mercadolivre", "shopee", "amazon", "magalu", "magazine luiza", "americanas", "shein", "aliexpress", "renner", "riachuelo", "c&a", "centauro", "netshoes", "casas bahia"]],
];
const INCOME_WORDS: [string, string[]][] = [
  ["💼 Salário", ["salario", "folha de pagamento", "pagamento de salario", "proventos", "remuneracao"]],
  ["💸 Pix recebido", ["pix recebido", "transferencia recebida", "transf recebida", "ted recebida", "doc recebido"]],
  ["🏷️ Vendas", ["venda", "mercado pago", "pagseguro", "stone", "sumup"]],
];

/** Categoria pelas palavras da descrição; null quando não reconhece. */
export function guessCategory(kind: Kind, description: string): string | null {
  const d = ` ${plain(description)} `;
  for (const [category, words] of kind === "expense" ? EXPENSE_WORDS : INCOME_WORDS) {
    if (words.some((w) => d.includes(w))) return category;
  }
  return null;
}

/** Pagamento de fatura e transferência entre as próprias contas: contariam o mesmo gasto duas vezes. */
export function isOwnTransfer(description: string): boolean {
  const d = plain(description);
  return /pagamento (de |da )?fatura|pagamento recebido|pgto fatura|fatura (do )?cartao|transferencia entre contas|entre contas proprias|aplicacao|resgate|rdb|cdb|poupanca/.test(d);
}

/** Chave para achar repetidos: mesmo dia, mesmo valor e mesmo tipo. */
export const sameMoneyKey = (r: { date: string; amountCents: number; kind: Kind }) => `${r.date}|${r.amountCents}|${r.kind}`;
