# 0001 — Fronteira de dados por tenant

**Status:** Aceita

## Contexto

O GlowHub é um SaaS multi-tenant com schema compartilhado: todas as empresas vivem nas mesmas tabelas. Filtrar por tenant só na aplicação falha no dia em que uma query esquece o `where`; e um erro desses vaza a agenda e o financeiro de outra empresa.

## Decisão

O `tenant_id` é a fronteira, e o banco é a última guarda. Toda tabela de domínio tem `tenant_id` não-nulo, FK para `tenants` com `on delete cascade`, e um índice que começa por ele. A role do app (`glowhub_app`, sem `BYPASSRLS`) roda em `withUser` e recebe `request.jwt.claims` por transação; as policies usam `auth_uid`, `is_tenant_member` e `has_tenant_role`. A conexão admin (`getDb`) ignora RLS e é usada em auth, billing, push, legal, rate limit, health, cron e canal público — em toda escrita admin o `tenant_id` é explícito. Exceção à regra da coluna só entra na allowlist do teste, com motivo escrito; a tabela precisa aparecer em `db/rls.sql`, habilitada ou com acesso revogado.

## Consequências

- Tabela nova sem `tenant_id`, sem cascade, sem índice ou fora de `db/rls.sql` derruba a suíte antes do merge.
- Consulta na conexão admin continua sendo responsabilidade de quem escreve; RLS não cobre esse caminho.
- A allowlist é auditada pelo próprio teste: entrada que sumiu ou que ganhou `tenant_id` também falha.

## Enforced by

`src/db/tenant-boundary.test.ts` percorre as tabelas exportadas pelo schema Drizzle e falha se falta `tenant_id`, se ele é anulável, se a FK não cascateia, se nenhum índice começa por ele, se a tabela não aparece em `db/rls.sql` ou se a allowlist está obsoleta. O mesmo teste exige que todo arquivo de `src/db/schema/` seja re-exportado pelo barrel — sem isso, uma tabela escondida escaparia.

O comportamento das policies (quem pode ler/escrever) é **Não fiscalizado** por teste automatizado: `db/rls.sql` aplica as policies, e `scripts/smoke-rls.mjs` cobre o caminho manualmente, fora do CI.

## Supersede

Nenhum.

**Superseded by:**
