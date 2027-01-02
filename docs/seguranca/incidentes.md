# Plano de resposta a incidentes

O que fazer se houver suspeita de vazamento ou acesso indevido aos dados do NorthFinance.
Responsável: o controlador indicado na Política de privacidade.

## 1. Conter (na primeira hora)

- [ ] Anotar a hora em que o problema foi percebido e como.
- [ ] Se o app estiver sendo explorado agora: na Vercel, **Settings > Deployment Protection** (ou pausar o projeto) para tirar o app do ar.
- [ ] Trocar as chaves na Vercel (**Settings > Environment Variables**) e fazer um novo deploy:
  - `AUTH_SECRET` (desloga todo mundo);
  - senha do banco no Neon (**Roles > Reset password**) e atualizar `DATABASE_URL`;
  - `ANTHROPIC_API_KEY`, `CRON_SECRET`, `VAPID_*` e `INVITE_CODE`, se puderem ter vazado.
- [ ] Se a falha veio de uma conta (GitHub, Vercel, Neon, Google): trocar a senha e encerrar as outras sessões.

## 2. Avaliar (até 24 horas)

- [ ] O que vazou? (e-mails, nomes, lançamentos, metas)
- [ ] De quantas pessoas?
- [ ] Por quanto tempo ficou exposto?
- [ ] Olhar os logs da Vercel (**Logs**, filtrar por `erro-servidor`) e o histórico do Neon.
- [ ] Corrigir a causa e subir a correção.

## 3. Comunicar (até 3 dias úteis)

Se o incidente puder causar risco ou dano relevante às pessoas (dados financeiros entram nisso), a LGPD e a
Resolução CD/ANPD nº 15/2024 pedem que sejam avisados, em até **3 dias úteis** depois de confirmado:

- [ ] **A ANPD**, pelo formulário de comunicação de incidente no site gov.br/anpd.
- [ ] **As pessoas afetadas**, por e-mail, em linguagem simples:
  - o que aconteceu e quando;
  - quais dados foram afetados;
  - o que já foi feito;
  - o que a pessoa pode fazer (por exemplo, ficar atenta a golpes);
  - o contato para dúvidas.

## 4. Registrar (sempre, mesmo sem vazamento)

Guardar por pelo menos 5 anos, num lugar privado (fora deste repositório, que é público):

- data e hora, o que aconteceu, dados e pessoas afetadas;
- o que foi feito em cada etapa;
- se a ANPD e as pessoas foram avisadas, e quando;
- o que mudou para não acontecer de novo.

## Prevenção que já existe

- Login só pelo Google; o app não guarda senhas.
- Toda consulta ao banco filtra pelo dono do dado.
- Limite de velocidade nas gravações e nas sugestões; limite de tentativas no código de convite.
- Regras de segurança no navegador (CSP, HTTPS obrigatório, bloqueio de iframe).
- Verificação automática em todo PR (auditoria de dependências, tipos e build) e Dependabot.
- Logs sem dados pessoais.
