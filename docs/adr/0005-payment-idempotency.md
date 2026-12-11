# 0005 — Idempotência de pagamento

**Status:** Aceita

## Contexto

Webhook é reentregue, o usuário clica duas vezes e o cron roda de novo. Se cada tentativa criar um lançamento novo, o cliente paga uma vez e o livro registra duas — ou o saldo da cobrança não fecha com o extrato.

## Decisão

Pagamento e lançamento no ledger carregam uma chave idempotente determinística, única por tenant. `journal_entries` tem índice único em (`tenant_id`, `idempotency_key`); `payments` tem o mesmo par. A confirmação usa `payment-confirm-<payment.id>`, o estorno usa `payment-refund-<payment.id>`, e `confirmPendingPayment` devolve `already: true` quando o status não é `pending` nem `failed`. Webhooks são gravados com índice único em (`provider`, `event_id`) antes de despachar o efeito no ledger.

## Consequências

- Repetir a mesma operação falha na unicidade ou vira no-op, nunca duplica receita.
- A chave precisa ser derivada do fato (id do pagamento, id da cobrança), não de `randomUUID()` em retry.
- Fora da garantia: o resgate de pacote e de assinatura ainda usa `randomUUID()` (`src/app/(app)/packages/actions.ts`, `src/app/(app)/subscriptions/actions.ts`) e pode duplicar a partida se o formulário repetir. Dívida registrada no AGENTS.md.

## Enforced by

**Não fiscalizado** por teste automatizado. A garantia está nos índices únicos de `src/db/schema/payments.ts` e `src/db/schema/ledger.ts` mais a checagem de status em `src/lib/payments/confirm.ts`. `src/lib/webhook-retry.test.ts` cobre o backoff de reentrega, não a dupla confirmação.

## Supersede

Nenhum.

**Superseded by:**
