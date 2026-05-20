# Dividir a grade em 4 períodos do dia + acelerar o carregamento

## Objetivo
1. Reorganizar a grade de turnos em **4 seções**: Madrugada, Manhã, Tarde, Noite.
2. Reduzir o tempo até a grade aparecer.

## Mudanças visuais (Torre.tsx)

Agrupar os slots por faixa horária:
- **Madrugada** — 00:00 às 05:59
- **Manhã** — 06:00 às 11:59
- **Tarde** — 12:00 às 17:59
- **Noite** — 18:00 às 23:59

Para cada período renderizar um bloco com:
- Cabeçalho com nome + ícone (Moon/Sunrise/Sun/Sunset da `lucide-react`) + contador "X/Y cobertos".
- O mesmo grid responsivo de botões atual (mesmas classes, mesmo dialog, mesmas legendas).
- O período que contém o turno **atual** abre automaticamente expandido; os outros podem ficar colapsáveis (usando `<details>` nativo para zero JS extra) — fechado por padrão no mobile, aberto no desktop.

Scroll automático continua levando ao slot atual; antes de fazer o scroll garantimos que o período dele esteja aberto.

Legendas e seção "Estado da Torre" permanecem como estão, abaixo dos 4 blocos.

## Otimizações de carregamento

**1. Render imediato com placeholder leve**
- Trocar o `<p>Carregando a Torre…</p>` por um **skeleton da grade** (4 cabeçalhos + grade de blocos cinza) para sensação instantânea.

**2. Quebrar o `load()` em duas fases**
Hoje `load()` faz em paralelo: slots + reservas + orados-hoje + reservas-próprias + **histórico de 90 dias**. O bloqueio são os joins/perfis e o histórico longo.

- Fase 1 (crítica, libera a grade): `fetchSlotsWithReservations()` + `fetchPrayedSlotIdsToday()`. `setLoading(false)` assim que voltar.
- Fase 2 (em background, sem bloquear a UI): reservas do usuário + `fetchPrayedSlotIdsHistory(user.id, 90)`. Os marcadores "meu" e "já orei aqui antes" aparecem assim que chegam.

**3. Cache em sessão (sessionStorage)**
- Em entrada na página, hidratar `slots`, `prayedSlotIds` e `mySlotIds` a partir de `sessionStorage` (se existirem e tiverem <60s). Em paralelo dispara o fetch real — quando chega, substitui. Isso torna re-visitas instantâneas dentro da mesma sessão.

**4. Memoizações**
- `useMemo` para o agrupamento por período (`{madrugada, manha, tarde, noite}` derivado de `slots`).
- Extrair o botão do slot em componente `SlotButton` envolto em `React.memo` para evitar re-render de 96 botões quando só um slot muda (flash, prayed, etc.).
- Mover handlers comuns para `useCallback`.

**5. Reduzir trabalho no realtime**
- O handler de `prayer_logs` INSERT hoje busca o `full_name` do autor via Supabase em cada evento. Manter um cache local (`Map<userId, name>`) já populado pelas reservas para evitar a query na maioria dos casos.

**6. Carregamento progressivo de assets**
- Manter o `<video>` do hero com `preload="metadata"` (já está). Adicionar `loading="lazy"` e `decoding="async"` nas imagens do poster — não bloqueia a grade.

## Arquivos a alterar
- `src/pages/Torre.tsx` — agrupar grade em 4 períodos, skeleton, fases de load, sessionStorage, memo do `SlotButton`.

## Não muda
- Esquema do banco, RLS, queries existentes, dialog de reserva, lógica de check-in, mural, anúncios, hero.
