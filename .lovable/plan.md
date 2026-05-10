# Entrar no mural sem confirmação

## Objetivo
Remover o toast de confirmação "Aparecer no mural ao vivo?". Ao clicar em "Estou orando agora", o usuário entra direto no mural.

## Mudança
Em `src/components/PrayingNowMural.tsx`, na função `enter()`:
- Manter apenas a checagem de login (toast pedindo login se deslogado).
- Remover o bloco que lê/escreve `ASKED_KEY` e dispara o toast com ação "Sim, entrar".
- Sempre setar `OPT_IN_KEY=1` e `setIAmIn(true)` direto.
- Remover a constante `ASKED_KEY` (não usada em mais nenhum lugar).

Nada mais muda: comportamento do botão Sair, presença, likes e comentários permanecem iguais.
