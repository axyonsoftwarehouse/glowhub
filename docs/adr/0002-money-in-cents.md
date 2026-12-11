# 0002 — Dinheiro em centavos inteiros

**Status:** Aceita

## Contexto

Preço digitado como texto, soma de comanda, rateio de desconto e relatório: em qualquer ponto, um valor em ponto flutuante acumula erro de arredondamento. No financeiro, um centavo de diferença impede o fechamento e destrói a confiança no livro.

## Decisão

Dinheiro é inteiro na menor unidade (centavos) no banco e na aplicação. As colunas de valor são `bigint` ou `integer` com sufixo `_cents` (`price_cents`, `amount_cents`, `total_cents`); nenhuma usa `numeric`, `real` ou `double precision`. A conversão de entrada (`parsePriceToCents`) e a formatação do domínio (`formatCentsToInput`, `formatCentsBRL`) ficam em `src/lib/money.ts`. A exceção conhecida é o preço de plano do billing da plataforma, exibido por `formatPrice` em `src/lib/billing/plans.ts`; é formatação de vitrine, não fonte de valor.

## Consequências

- Divisão de valor só para exibição; o resultado não volta para o banco.
- A entrada de texto usa `Number` uma vez, mas o retorno é sempre inteiro arredondado.
- `src/lib/billing/plans.ts` ainda formata por conta própria (`Intl`); unificar em `src/lib/money.ts` é dívida, não requisito de correção.

## Enforced by

`src/lib/money.test.ts` cobre os formatos pt-BR, prefixo `R$`, rejeição de negativo e arredondamento da conversão. `src/db/money-in-cents.test.ts` percorre o schema e falha se alguma coluna `*_cents` deixar de ser inteira.

## Supersede

Nenhum.

**Superseded by:**
