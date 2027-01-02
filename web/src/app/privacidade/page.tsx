// Política de Privacidade: aberta para qualquer pessoa, sem login (o Google exige).
// Os dados do responsável e a data ficam em lib/legal.ts (a mesma versão dos Termos de uso).
import Link from "next/link";

import { Brand } from "@/components/brand";
import { CONTACT_EMAIL, RESPONSIBLE, TERMS_UPDATED } from "@/lib/legal";

export const metadata = { title: "Política de Privacidade · NorthFinance" };

const h2 = "pt-3 text-lg font-bold";
const list = "list-disc space-y-1 pl-5";
const link = "text-primary underline";

const USES = [
  { data: "Nome e e-mail da conta Google", why: "Saber quem você é e separar os seus dados dos das outras pessoas", basis: "Execução do contrato (os Termos de uso)" },
  { data: "Lançamentos, contas a vencer, metas e categorias que você cria", why: "Mostrar as suas finanças para você", basis: "Execução do contrato" },
  { data: "Perguntas ao assistente e os lançamentos consultados", why: "Responder às suas perguntas", basis: "Consentimento (você aceita antes de usar)" },
  { data: "Aparelho que aceitou receber avisos", why: "Mandar os lembretes que você ligou", basis: "Consentimento (você pode desligar no Menu)" },
  { data: "Sugestões que você envia", why: "Melhorar o app", basis: "Legítimo interesse" },
  { data: "Data e versão do aceite dos Termos", why: "Comprovar o que foi aceito e quando", basis: "Exercício regular de direitos" },
  { data: "Registros técnicos da hospedagem (endereço de acesso, horário)", why: "Segurança e correção de problemas", basis: "Legítimo interesse" },
];

const PROCESSORS = [
  { name: "Vercel", what: "Hospeda o site e o app", where: "Servidor em São Paulo", href: "https://vercel.com/legal/privacy-policy" },
  { name: "Neon", what: "Banco de dados onde ficam os seus lançamentos", where: "Servidor em São Paulo", href: "https://neon.com/privacy-policy" },
  { name: "Google", what: "Login (o app nunca vê a sua senha)", where: "Serviço global", href: "https://policies.google.com/privacy" },
  { name: "Anthropic", what: "Assistente de IA, só se você usar", where: "Estados Unidos", href: "https://www.anthropic.com/legal/privacy" },
];

export default function Page() {
  return (
    <main className="mx-auto max-w-2xl space-y-4 px-5 py-8 leading-relaxed">
      <Link href="/"><Brand /></Link>
      <h1 className="text-3xl font-extrabold">Política de Privacidade</h1>
      <p><i>Última atualização: {TERMS_UPDATED}</i></p>
      <p>
        Esta página explica, de forma simples, quais dados o NorthFinance guarda, para que usa e quais são os seus direitos pela Lei Geral de Proteção de Dados (LGPD). Ela vale junto com os{" "}
        <Link href="/termos" className={link}>Termos de uso</Link>.
      </p>

      <h2 className={h2}>Quais dados o app guarda</h2>
      <ul className={list}>
        <li><b>Da sua conta Google:</b> o seu <b>nome</b> e o seu <b>e-mail</b>. A foto de perfil aparece no app, mas vem direto do Google e não fica guardada. O app <b>nunca</b> vê a sua senha.</li>
        <li><b>O que você anota:</b> gastos e ganhos (valor, categoria, descrição e data), contas a vencer, metas, categorias que você cria e o dia do salário.</li>
        <li><b>Extrato importado:</b> o arquivo é lido no seu aparelho e <b>não</b> é enviado nem guardado. Só os lançamentos que você confirmar são salvos.</li>
      </ul>
      <p>O app <b>não</b> se conecta ao seu banco, <b>não</b> vende dados e <b>não</b> mostra anúncios.</p>

      <h2 className={h2}>Para que cada dado é usado</h2>
      <ul className="space-y-2">
        {USES.map((u) => (
          <li key={u.data} className="rounded-2xl border border-line p-4">
            <p className="font-semibold">{u.data}</p>
            <p className="mt-1 text-sm"><span className="text-muted">Para quê:</span> {u.why}</p>
            <p className="text-sm"><span className="text-muted">Base legal:</span> {u.basis}</p>
          </li>
        ))}
      </ul>

      <h2 className={h2}>Assistente de IA (opcional)</h2>
      <ul className={list}>
        <li>Só funciona depois que você <b>aceita</b> o aviso que aparece na primeira vez.</li>
        <li>Para responder, ele consulta os <b>seus</b> lançamentos e envia à Anthropic, a empresa da IA Claude, só o necessário para a pergunta.</li>
        <li><b>Não</b> são enviados o seu e-mail, o seu nome nem a sua foto. Pelas regras da Anthropic, os dados enviados pela API <b>não</b> são usados para treinar a IA.</li>
        <li>O assistente só <b>consulta</b>: não cria, não muda e não apaga nada.</li>
      </ul>

      <h2 className={h2}>Empresas que ajudam a fazer o app funcionar</h2>
      <p>Elas processam dados só para prestar o serviço e seguem as próprias regras de proteção de dados:</p>
      <ul className={list}>
        {PROCESSORS.map((p) => (
          <li key={p.name}><a href={p.href} className={link}>{p.name}</a>: {p.what}. {p.where}.</li>
        ))}
      </ul>

      <h2 className={h2}>Quem consegue ver</h2>
      <ul className={list}>
        <li><b>Você:</b> só os seus próprios dados. Uma pessoa nunca vê os lançamentos de outra dentro do app.</li>
        <li><b>O responsável pelo app:</b> por cuidar do banco de dados, tecnicamente tem acesso a ele. Esse acesso é usado só para manutenção e correção de problemas.</li>
      </ul>

      <h2 className={h2}>Cookies e armazenamento no aparelho</h2>
      <p>
        O app usa só o <b>essencial</b> para funcionar: um cookie que mantém você conectado e outro que lembra se você escondeu os valores. No aparelho ficam também preferências como tema e avisos que você já fechou. Não há cookies de propaganda nem de rastreamento, por isso não pedimos aceite de cookies.
      </p>

      <h2 className={h2}>Por quanto tempo os dados ficam</h2>
      <ul className={list}>
        <li><b>Seus lançamentos e metas:</b> enquanto a sua conta existir.</li>
        <li><b>Conta apagada:</b> tudo é apagado de vez 3 dias depois do pedido.</li>
        <li><b>Sugestões enviadas:</b> enquanto forem úteis para melhorar o app. Você pode pedir para apagar a qualquer momento.</li>
        <li><b>Registros técnicos da hospedagem:</b> apagados automaticamente pela Vercel em poucos dias.</li>
      </ul>

      <h2 className={h2}>Seus direitos</h2>
      <p>Pela LGPD, você pode a qualquer momento:</p>
      <ul className={list}>
        <li><b>Ver e baixar</b> os seus dados: <b>Menu, Seus dados, Baixar meus dados</b>.</li>
        <li><b>Corrigir</b> ou <b>apagar</b> lançamentos: no <b>Extrato</b>.</li>
        <li><b>Apagar tudo</b>: <b>Menu, Seus dados, Apagar minha conta</b> (3 dias para mudar de ideia).</li>
        <li><b>Retirar o consentimento</b> do assistente ou dos avisos, e pedir informações sobre com quem os dados são compartilhados.</li>
      </ul>
      <p>Para qualquer outro pedido, escreva para <a href={`mailto:${CONTACT_EMAIL}`} className={link}>{CONTACT_EMAIL}</a>. A resposta vem em até 15 dias.</p>

      <h2 className={h2}>Segurança e incidentes</h2>
      <p>
        A conexão é sempre criptografada (HTTPS), o banco fica protegido e cada consulta só enxerga os dados de quem está conectado. Se acontecer um incidente que possa trazer risco para você, avisamos os usuários afetados e a Autoridade Nacional de Proteção de Dados (ANPD) o quanto antes.
      </p>

      <h2 className={h2}>Responsável e encarregado de dados</h2>
      <ul className={list}>
        <li><b>Controlador e encarregado:</b> {RESPONSIBLE}, pessoa física, Brasil.</li>
        <li><b>Contato:</b> <a href={`mailto:${CONTACT_EMAIL}`} className={link}>{CONTACT_EMAIL}</a></li>
      </ul>

      <h2 className={h2}>Mudanças nesta política</h2>
      <p>Quando esta política mudar de forma importante, o app mostra um aviso e pede o seu aceite de novo.</p>
    </main>
  );
}
