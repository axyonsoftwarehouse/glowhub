# GlowHub

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## O que é

SaaS multi-tenant de agendamento e gestão para salões, barbearias, clínicas de estética e spas. O diferencial é o financeiro auditável: partidas dobradas, centavos inteiros e idempotência. O canal público de reserva (`/book`) atende o cliente final por subdomínio, sem sessão.

## Stack

- Node `>=22.12.0` (`package.json`); Next 16.3.8 (App Router, Turbopack), React 19.2.8 e TypeScript.
- Postgres (Neon) com RLS; Drizzle ORM `^0.45.3` e Zod `^4.6.5`; Better Auth `^1.7.7`; Tailwind `^4`.
- Testes: Vitest `^5.0.3` (`npm test`) e Playwright `^1.63.0` (`npm run test:e2e`).
- Deploy na Vercel; CI em `.github/workflows/ci.yml`; schema em `src/db/schema/` e policies em `db/rls.sql`.

## Regras que o código mantém

Cada linha é uma lei que o código já obedece. A última coluna diz o que quebra se alguém violar.

| Regra | Por quê | Enforced by |
|---|---|---|
| Toda tabela de domínio tem `tenant_id` não-nulo, FK em cascata, índice que começa nele e entrada em `db/rls.sql` | RLS só protege se a coluna existir e a tabela estiver na lista; sem índice, a policy varre a tabela e o custo impede o isolamento de escalar | `src/db/tenant-boundary.test.ts` |
| Dinheiro é inteiro em centavos (`*_cents`), nunca float ou `numeric`; entrada e exibição canônica em `src/lib/money.ts` | Ponto flutuante perde centavo em soma, rateio e relatório | `src/lib/money.test.ts` e `src/db/money-in-cents.test.ts` |
| Lançamento contábil não se edita nem se apaga; correção é lançamento reverso | O livro é auditoria: reescrever o passado apaga a trilha de quem cobrou o quê | `Não fiscalizado` — triggers e revogação de grants em `db/rls.sql`; nenhum teste automatizado exercita o trigger ou o `revoke` |
| Conversão entre hora de parede do tenant e UTC sai de `src/lib/timezone.ts` | Offset manual e `toISOString()` de um instante erram o dia no Brasil | `src/lib/timezone.test.ts` |
| Pagamento repetido não cobra duas vezes: chave idempotente por operação | Webhook reentregue ou duplo clique não podem duplicar receita nem baixa | `Não fiscalizado` — unicidade em `src/db/schema/payments.ts` e `src/db/schema/ledger.ts`, sem teste que repita a confirmação |

A tabela não cabe o detalhe: os ADRs em `docs/adr/README.md` explicam a decisão e nomeiam arquivo, função e teste.

## Mapa

Onde cada coisa mora. Este mapa é o que um agente lê antes de procurar no escuro.

- `src/app/` — rotas e Server Actions do App Router.
- `src/lib/` — regras de domínio; dinheiro em `src/lib/money.ts`, fuso em `src/lib/timezone.ts`, ledger em `src/lib/ledger.ts`.
- `src/db/schema/` — fonte de verdade das tabelas, dividida por domínio.
- `db/rls.sql` — funções, triggers, policies e grants aplicados depois das migrations.
- `drizzle/` — migrations versionadas; nunca aplique schema com `drizzle-kit push`.
- `docs/architecture.md` — decisões e modelo de dados; `docs/domain.md` — linguagem do domínio.
- `docs/adr/` — uma decisão por arquivo, com o teste que a mantém.

Retratos datados (mapas gerados, relatórios) apontam para cá e declaram a data e o commit de origem; não são a fonte.

## Comandos

- `npm run lint`
- `npm test`
- `npm run build`
- `npm run test:e2e`
- `npm run docs:check`

## Não fazer

- Não edite dentro do bloco `nextjs-agent-rules`: o `next dev` o reescreve; qualquer regra do projeto entra fora dele.
- Não use `parseFloat` nem guarde float para dinheiro — converta com `parsePriceToCents` e persista centavos.
- Não confie só no filtro da aplicação: query de domínio roda em `withUser` (RLS) ou, na conexão admin, com `tenant_id` explícito.
- Não edite `drizzle/` à mão nem rode `drizzle-kit push`; gere a migration com `npm run db:generate`.

## Pendências conhecidas

- Backlog priorizado e riscos: `docs/relatorio-projeto.md`. Os bloqueios para cliente real hoje são o e-mail (sem `RESEND_API_KEY`, `src/lib/email.ts` só loga, e não há retry de envio), banco de produção dedicado com domínio próprio e revisão final de segurança, e push/EAS do app mobile.
- Telas que ainda derivam dia/mês em UTC, sem `src/lib/timezone.ts`: `src/app/(app)/closing/page.tsx`, `src/app/(app)/reports/page.tsx` e `src/app/(app)/reports/profitability/page.tsx` (além de `src/app/(app)/clients/page.tsx`, `src/app/(app)/loyalty/actions.ts` e `src/app/api/v1/appointments/route.ts`). A partir das 21h em São Paulo, o período vira o dia seguinte.
- Resgates de pacote e assinatura usam chave idempotente aleatória (`src/app/(app)/packages/actions.ts`, `src/app/(app)/subscriptions/actions.ts`): repetir o formulário pode duplicar a partida no ledger.
- Agendamento duplo não está em aberto: a exclusion constraint `appointments_no_overlap` está em `drizzle/0002_appointments_no_overlap.sql` e é aplicada pelas migrations, embora não apareça no schema Drizzle.
