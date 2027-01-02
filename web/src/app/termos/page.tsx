// Termos de uso: abertos para qualquer pessoa, sem login. Os dados do responsável ficam em lib/legal.ts.
import Link from "next/link";

import { Brand } from "@/components/brand";
import { CONTACT_EMAIL, RESPONSIBLE, TERMS_UPDATED } from "@/lib/legal";

export const metadata = { title: "Termos de uso · NorthFinance" };

const h2 = "pt-3 text-lg font-bold";
const list = "list-disc space-y-1 pl-5";
const link = "text-primary underline";

export default function Page() {
  return (
    <main className="mx-auto max-w-2xl space-y-4 px-5 py-8 leading-relaxed">
      <Link href="/"><Brand /></Link>
      <h1 className="text-3xl font-extrabold">Termos de uso</h1>
      <p><i>Última atualização: {TERMS_UPDATED}</i></p>
      <p>
        Estes termos explicam as regras para usar o NorthFinance. Ao aceitar, você concorda com eles e com a{" "}
        <Link href="/privacidade" className={link}>Política de privacidade</Link>. Se tiver qualquer dúvida, fale com a gente pelo e-mail do fim da página.
      </p>

      <h2 className={h2}>1. O que é o NorthFinance</h2>
      <p>
        Um aplicativo para você anotar o que entra e o que sai do seu dinheiro, acompanhar suas metas e entender para onde ele está indo. O acesso é por convite e, hoje, é <b>gratuito</b>.
      </p>

      <h2 className={h2}>2. O que o NorthFinance não faz</h2>
      <ul className={list}>
        <li>Não é banco nem instituição financeira: <b>não guarda, não recebe e não movimenta dinheiro</b>. Ele só anota o que você informa.</li>
        <li>Não se conecta à sua conta bancária. Quando você importa um extrato, o arquivo é lido no seu aparelho e só os lançamentos que você confirmar são salvos.</li>
        <li>Não dá recomendação de investimento. Números, gráficos, simulações e respostas do assistente servem para organizar, não substituem um profissional.</li>
      </ul>

      <h2 className={h2}>3. Quem pode usar</h2>
      <ul className={list}>
        <li>Pessoas com <b>18 anos ou mais</b>, com uma conta Google e um convite válido.</li>
        <li>A conta é pessoal: não compartilhe o seu acesso e não venda ou repasse convites.</li>
      </ul>

      <h2 className={h2}>4. Suas responsabilidades</h2>
      <ul className={list}>
        <li>Manter a sua conta Google segura. Quem tiver acesso a ela consegue entrar no seu NorthFinance.</li>
        <li>Conferir o que anota e o que importa. Os totais do app dependem dos dados que você coloca.</li>
        <li>Não tentar acessar dados de outras pessoas, atrapalhar o funcionamento do app, automatizar acessos em massa ou usar o app para algo ilegal.</li>
      </ul>

      <h2 className={h2}>5. Nossas responsabilidades</h2>
      <ul className={list}>
        <li>Proteger os seus dados como explicado na <Link href="/privacidade" className={link}>Política de privacidade</Link>.</li>
        <li>Manter o app funcionando da melhor forma possível. Ele pode ficar fora do ar por alguns momentos para manutenção ou por falhas de serviços que usamos.</li>
        <li>Avisar você dentro do app sobre mudanças importantes.</li>
      </ul>

      <h2 className={h2}>6. Assistente de IA</h2>
      <p>
        O assistente é opcional e só funciona depois que você aceita o aviso dele. As respostas são geradas por inteligência artificial e <b>podem conter erros</b>: confira antes de tomar qualquer decisão.
      </p>

      <h2 className={h2}>7. Preço</h2>
      <p>
        O NorthFinance é gratuito hoje. Se um dia existir um plano pago, o preço e as condições serão avisados com antecedência, e <b>nada será cobrado sem o seu aceite</b>. O que você já usa de graça continua disponível até lá.
      </p>

      <h2 className={h2}>8. Encerrar a conta</h2>
      <ul className={list}>
        <li>Você pode sair quando quiser em <b>Menu, Seus dados, Apagar minha conta</b>. Você tem 3 dias para mudar de ideia; depois disso, todos os seus dados são apagados.</li>
        <li>Antes de sair, você pode baixar uma planilha com tudo o que anotou.</li>
        <li>Contas que desrespeitarem estes termos podem ser suspensas ou encerradas, com aviso sempre que possível.</li>
      </ul>

      <h2 className={h2}>9. Mudanças nestes termos</h2>
      <p>
        Quando estes termos mudarem de forma importante, o app mostra um aviso e pede o seu aceite de novo. Se não concordar, você pode encerrar a conta a qualquer momento.
      </p>

      <h2 className={h2}>10. Responsável e contato</h2>
      <ul className={list}>
        <li><b>Responsável pelo NorthFinance:</b> {RESPONSIBLE}, pessoa física, Brasil.</li>
        <li><b>Contato:</b> <a href={`mailto:${CONTACT_EMAIL}`} className={link}>{CONTACT_EMAIL}</a></li>
      </ul>

      <h2 className={h2}>11. Lei e foro</h2>
      <p>
        Estes termos seguem as leis do Brasil, como o Código de Defesa do Consumidor, o Marco Civil da Internet e a Lei Geral de Proteção de Dados. Qualquer discussão pode ser levada ao foro da cidade onde você mora.
      </p>
    </main>
  );
}
