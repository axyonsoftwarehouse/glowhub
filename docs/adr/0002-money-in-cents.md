# 0002 — Dinheiro em centavos inteiros

**Status:** Aceita

## Contexto

Preço digitado como texto, soma de comanda, rateio de desconto e relatório: em qualquer ponto, um valor em ponto flutuante acumula erro de arredondamento. No financeiro, um centavo de diferença impede o fechamento e destrói a confiança no livro.

## Decisão

Dinheiro é inteiro na menor unidade (centavos) no banco e na aplicação. As colunas de valor são `bigint` ou `integer` com sufixo `_cents` (`price_cents`, `amount_cents`, `total_cents`). A conversão de e para texto acontece só em `src/lib/money.ts`: `parsePriceToCents` na entrada, `formatCentsToInput` e `formatCentsBRL` na saída. Nenhum valor não-inteiro é persistido.

## Consequências

- Divisão de valor só para exibição; o resultado não volta para o banco.
- A entrada de texto usa `Number` uma vez, mas o retorno é sempre inteiro arredondado.
- Relatórios e somas operam em inteiros, sem tolerância de arredondamento.

## Enforced by

`src/lib/money.test.ts` cobre os formatos pt-BR, prefixo `R$`, rejeição de negativo e arredondamento da conversão.

## Supersede

Nenhum.

**Superseded by:**
