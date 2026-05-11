
# Badges de Conquistas — Medalhas douradas no Dashboard

## Objetivo
Substituir os 3 badges atuais por uma grade de medalhas circulares douradas, cobrindo os 9 marcos de sequência (`STREAK_MILESTONES`) + 3 conquistas temáticas já existentes. Sem nova tabela: tudo derivado de `streak`, `mySlots` e `supportedCount` que o Dashboard já carrega.

## Catálogo (12 medalhas)

**Marcos da chama** (de `streak-milestones.ts`):
1. Primeira fagulha — 3 dias
2. Semana de fogo — 7 dias
3. Quinzena fiel — 14 dias
4. Hábito formado — 21 dias
5. Atalaia Fiel — 30 dias
6. Vigília firme — 60 dias
7. Centena de fogo — 100 dias
8. Meio ano em chamas — 180 dias
9. Ano da Torre — 365 dias

**Temáticas**:
10. Sentinela da Madrugada — turno entre 00h–05h
11. Coração Disponível — apoiou ≥1 pedido
12. Guardião dos Turnos — ≥3 turnos reservados (novo, derivado de `mySlots.length`)

## Visual (medalhas circulares douradas)

Cada medalha:
- Círculo 64px (mobile) / 72px (md+) com gradiente `from-amber-400 via-yellow-500 to-amber-600`, anel externo `ring-2 ring-gold/40` e `shadow-[0_0_20px_-4px_hsl(var(--gold)/0.5)]` quando desbloqueada.
- Bloqueada: tons `from-muted to-muted/60`, ícone `text-muted-foreground`, opacidade 60%, sem glow.
- Ícone `Flame` (lucide) centralizado para marcos de chama; `Moon` (madrugada), `HandHeart` (apoio), `ShieldCheck` (guardião).
- Título curto abaixo (text-xs, 2 linhas máx), e contagem do critério (ex: "30d") para os marcos de sequência.
- `title` HTML com a descrição completa (tooltip nativo) — sem dependência nova.
- Animação sutil: `transition-transform hover:scale-105` e, na primeira renderização das desbloqueadas, leve `animate-in fade-in zoom-in` escalonado.

## Layout no card "Conquistas"

- Continua dentro do `glass rounded-xl` existente em `Dashboard.tsx` (~linha 287).
- Header: título "Conquistas" + contador `{desbloqueadas}/{total}` à direita.
- Grade: `grid grid-cols-4 sm:grid-cols-6 gap-3` para caber 12 medalhas em 3 linhas no mobile (390px) e 2 linhas em sm+.
- Próximo marco: pequena linha abaixo da grade reaproveitando `progressToNext(streak)` — "Faltam X dias para {next.title}" + barra fina dourada.

## Detalhes técnicos

- Novo componente `src/components/AchievementBadge.tsx` (props: `icon`, `title`, `criterion`, `earned`, `description`).
- Novo arquivo `src/lib/achievements.ts` exportando `getAchievements({ streak, mySlots, supportedCount })` que retorna a lista ordenada — derivada de `STREAK_MILESTONES` + 3 temáticas. Mantém fonte única.
- Em `Dashboard.tsx`: importar e renderizar `getAchievements(...)` no card existente; remover os 3 `<Badge>` atuais.
- Sem mudanças em rotas, sem backend, sem novas dependências.

## Fora de escopo
- Persistir data de desbloqueio, toasts de "nova conquista", página dedicada `/conquistas`, partilha social. Podem entrar numa segunda iteração.
