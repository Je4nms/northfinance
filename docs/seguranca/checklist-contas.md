# Checklist das contas (feito pelo dono do projeto)

Configurações que não ficam no código. Marque quando fizer.

## Verificação em 2 etapas

- [ ] **GitHub**: foto de perfil > Settings > Password and authentication > Two-factor authentication.
- [ ] **Vercel**: foto de perfil > Account Settings > Authentication > Two-Factor Authentication.
- [ ] **Neon**: foto de perfil > Account settings > Security (ou entrar no Neon pelo GitHub/Google, que já têm 2 etapas).
- [ ] **Google** (a conta usada no login e no Google Cloud): myaccount.google.com > Segurança > Verificação em duas etapas.

## Backup do banco

- [ ] Neon > projeto > **Settings > Storage** (ou "History retention"): ver por quantos dias dá para voltar o banco no tempo.
- [ ] Anotar aqui: ___ dias.

## GitHub

- [ ] Settings > **Code security**: ligar *Secret scanning* e *Push protection* (avisa e bloqueia se uma chave for enviada por engano).
- [ ] Settings > **Branches**: proteger a `main` exigindo a verificação "Verificar" passar antes de juntar um PR.
- [ ] Settings > General: ligar *Automatically delete head branches*.

## Acesso

- [ ] Só você tem acesso de dono no GitHub, na Vercel, no Neon e no Google Cloud.
- [ ] Revisar a cada 6 meses e remover quem não precisa mais.
