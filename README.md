# Portal de Gestão — Academia

Dashboard web desktop para personais e gestores de academia. Este repositório é um **projeto independente**; configure o Git remoto e o Supabase do **seu** cliente (veja abaixo).

## Stack

- React 18 + Vite
- Supabase (projeto dedicado ao cliente)
- React Router v6
- Design: industrial dark, Space Grotesk + Syne

## Rotas

- `/login` — autenticação
- `/dashboard` — visão geral (alunos, treinos, ranking)
- `/alunos` — lista + cadastro de alunos
- `/alunos/:id` — perfil completo (treinos, histórico, gamificação, dados)
- `/treinos` — biblioteca de todos os treinos prescritos

## Setup

```bash
npm install
cp .env.example .env
npm run dev
```

Personalize nome e tagline na UI com `VITE_APP_NAME` e `VITE_APP_TAGLINE` no `.env` (veja `.env.example`).

## Repositório Git (projeto novo)

Se você clonou de um template e vai publicar em **outro** repositório:

1. Crie um repositório vazio no GitHub (ou outro host) para este cliente.
2. Este clone deve apontar `origin` para esse repositório, e não para o template público.

Após criar o repositório novo (troque a URL):

```bash
git remote rename origin upstream
git remote add origin https://github.com/SEU_USUARIO/SEU_REPO.git
git push -u origin main
```

Assim `upstream` mantém referência opcional ao template; pushes vão só para o seu `origin`.

## Configuração inicial no Supabase

1. Use um **projeto Supabase separado** por cliente (URL e chaves no `.env`).
2. Execute `scripts/portal_auth.sql` no SQL Editor
3. Vincule seu usuário à tabela `personais`:

```sql
INSERT INTO public.personais (nome, email, auth_user_id, role)
SELECT 'Seu Nome', 'seu@email.com', id, 'gestor'
FROM auth.users WHERE email = 'seu@email.com'
ON CONFLICT (email) DO UPDATE
  SET auth_user_id = EXCLUDED.auth_user_id, role = 'gestor';
```

4. Acesse `/login` com o e-mail/senha do Supabase Auth

## Funcionalidades MVP

| Feature | Status |
|---|---|
| Login com Supabase Auth | ✅ |
| Dashboard com métricas | ✅ |
| Cadastro de alunos | ✅ |
| Prescrição de treinos | ✅ |
| Histórico de treinos realizados | ✅ |
| Gamificação — pontos e badges | ✅ |
| Biblioteca de treinos | ✅ |
| Perfil detalhado do aluno | ✅ |

## Deploy sugerido

- Vercel (zero config Vite) ou outro host estático
- Use um domínio ou subdomínio do **cliente** (ex.: `portal.cliente.com.br`)
