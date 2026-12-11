# 0003 — Livro contábil append-only

**Status:** Aceita

## Contexto

O financeiro do GlowHub é auditável: cada cobrança, pagamento, comissão e repasse vira partida dobrada. Se um lançamento puder ser editado ou apagado, o histórico deixa de provar o que aconteceu e a conciliação vira opinião.

## Decisão

`journal_entries` e `journal_lines` não recebem `UPDATE` nem `DELETE` da role do app. Os grants são revogados em `db/rls.sql`, e um trigger (`prevent_ledger_mutation`) bloqueia `UPDATE` como segunda barreira. Correção é um lançamento novo que inverte as partidas (`reverseLines` em `src/lib/ledger.ts`) e aponta para o original em `reverses_entry_id`. Um constraint trigger deferido (`assert_entry_balanced`) garante débitos = créditos no commit.

## Consequências

- Erro não é corrigido, é estornado: o saldo é sempre derivado das partidas.
- Nenhuma coluna de saldo pode ser mantida à mão no livro.
- O trigger cobre `UPDATE`; `DELETE` continua possível na conexão admin e via cascade de `tenants`. Nenhum caminho do app usa esses atalhos.
- Apagar dados de um tenant remove o histórico junto (cascade), o que é aceitável só porque a exclusão é da conta inteira.

## Enforced by

**Não fiscalizado** por teste automatizado. O bloqueio real está em `db/rls.sql` (trigger e `revoke`), verificado manualmente por `scripts/smoke-ledger.mjs`. `src/lib/ledger.test.ts` cobre só o formato de `reverseLines`, não tenta um `UPDATE` no banco.

## Supersede

Nenhum.

**Superseded by:**
