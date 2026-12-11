# 0004 — Fuso do tenant e uma função única de "hoje"

**Status:** Aceita

## Contexto

Agenda, fechamento de caixa e relatório dependem de data de calendário, não de instante. O servidor roda em UTC: às 21h de São Paulo o `toISOString()` já aponta para o dia seguinte, e um agendamento "de hoje" cai no dia errado. Cada tela resolver isso por conta própria multiplica o mesmo bug.

## Decisão

A conversão entre hora de parede do tenant e UTC mora em `src/lib/timezone.ts`. `zonedTimeToUtc` monta o instante a partir de data, hora e fuso; `zonedDateKey` e `todayInTimeZone` devolvem a data de calendário; `formatInTimeZone` e `zonedMinutesOfDay` leem o relógio local. O fuso vem da filial (`branches.timezone`, padrão `America/Sao_Paulo`). `new Date()` continua permitido para instantes (timestamps), mas "hoje" e início/fim de dia nunca são derivados de `toISOString()` de um instante.

## Consequências

- Toda função nova que precise de calendário importa de `src/lib/timezone.ts`.
- Testes de data usam um `now` injetado, sem depender do relógio da máquina.
- O fuso é dado do tenant/filial, não configuração global do processo.

## Enforced by

`src/lib/timezone.test.ts` cobre conversão local → UTC, formatação, minutos do dia e o caso de 23h em São Paulo que ainda é o dia anterior no calendário local.

## Supersede

Nenhum.

**Superseded by:**
