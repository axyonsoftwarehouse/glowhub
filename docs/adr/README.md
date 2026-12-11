# Architecture decision records

Cada arquivo aqui registra uma decisão sobre como o projeto é construído: o que escolhemos, por quê, e o que ele exige do código que vem depois. São curtos de propósito.

## Regras

- **Uma decisão por arquivo**, numerado em ordem: NNNN seguido de título curto em kebab-case. Copie `0000-template.md`.
- **ADR mesclado não é reescrito.** Quando a decisão muda, entra um ADR novo que a substitui, e o antigo recebe `Superseded by NNNN`. Corrigir typo ou caminho velho é permitido.
- **Toda decisão de arquitetura, ou mudança numa, vem com ADR no mesmo pull request.** Isso vale para tabela que quebra um padrão, chamada externa nova, família de job nova, serviço opcional novo, e mudança em dinheiro, tempo, acesso ou storage.
- **Nomeie o código.** O ADR aponta o arquivo, a função e o teste que o mantêm verdadeiro. Decisão que nenhum teste fiscaliza diz isso em `Enforced by`.
- Caminhos citados aqui são verificados no CI: renomear arquivo falha o build até o ADR nomear o novo lugar.

## Índice

| ADR | Decisão |
|---|---|
| [0001](0001-tenant-boundary.md) | O tenant é a fronteira de dados; RLS e `tenant_id` em toda tabela de domínio |
| [0002](0002-money-in-cents.md) | Dinheiro é inteiro em centavos, convertido só em um módulo |
| [0003](0003-ledger-append-only.md) | Lançamento contábil não se edita; corrige-se com partida nova |
| [0004](0004-time-and-today.md) | Fuso do tenant e uma função única de "hoje" |
| [0005](0005-payment-idempotency.md) | Chave idempotente por operação: repetir não cobra duas vezes |
