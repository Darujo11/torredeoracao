# Mural aberto a todos + histórico de 24h persistido

## Objetivos
1. Qualquer usuário (logado ou não) vê comentários e curtidas, incluindo histórico das últimas 24h.
2. Qualquer usuário logado pode marcar presença, sem precisar ser dono do slot atual nem ter reservado.
3. Comentários e curtidas passam a ser persistidos por 24h (em vez de efêmeros via broadcast).

## Banco (migração)

### Tabela `mural_messages`
```sql
create table public.mural_messages (
  id uuid primary key default gen_random_uuid(),
  slot_index int not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  avatar_url text,
  text text not null check (char_length(text) between 1 and 240),
  created_at timestamptz not null default now()
);
create index on public.mural_messages (created_at desc);
alter table public.mural_messages enable row level security;
create policy "mural_messages select all" on public.mural_messages for select using (true);
create policy "mural_messages insert own" on public.mural_messages for insert
  to authenticated with check (auth.uid() = user_id);
alter publication supabase_realtime add table public.mural_messages;
alter table public.mural_messages replica identity full;
```

### Tabela `mural_likes`
```sql
create table public.mural_likes (
  id uuid primary key default gen_random_uuid(),
  slot_index int not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (slot_index, user_id, (date_trunc('day', created_at)))
);
```
(unique simples por `(slot_index, user_id)` é insuficiente porque o slot_index se repete a cada dia — usar a chave acima ou simplesmente `(slot_index, user_id, created_at::date)` via expression index. Plano: usar índice único parcial por dia.)

```sql
create unique index mural_likes_unique_per_day on public.mural_likes
  (slot_index, user_id, ((created_at at time zone 'utc')::date));
alter table public.mural_likes enable row level security;
create policy "mural_likes select all" on public.mural_likes for select using (true);
create policy "mural_likes insert own" on public.mural_likes for insert
  to authenticated with check (auth.uid() = user_id);
alter publication supabase_realtime add table public.mural_likes;
alter table public.mural_likes replica identity full;
```

### Limpeza 24h
Job leve via `pg_cron` (se disponível) deletando rows com `created_at < now() - interval '24 hours'`. Como fallback, a UI já filtra pelo `created_at >= now() - 24h`, então linhas antigas só ocupam espaço sem aparecer. Habilitar pg_cron se possível; senão, deixar linha de TODO.

## Front (`src/components/PrayingNowMural.tsx`)

1. **Remover gate de dono do slot** em `enter()`: mantém apenas "precisa estar logado". Atualizar a auto-opt-in para não exigir `isOwner`. Remover o estado/effect `isOwner` (ou manter só para mensagens auxiliares, se quiser destacar quem é dono).
2. **Trocar broadcast por persistência**:
   - Ao montar (e ao trocar `slotIdx`): buscar `mural_messages` e `mural_likes` das últimas 24h (`created_at >= now() - 24h`) ordenados por `created_at`. Para likes, contar usuários distintos do `slotIdx` atual; para comentários, listar.
   - Subscrever via `supabase.channel('mural:db').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'mural_messages' }, ...)` e idem `mural_likes`. Filtrar no handler pelos últimos 24h e atualizar estado.
   - `sendComment`: `await supabase.from('mural_messages').insert({...})`. Otimista local opcional (id temporário).
   - `toggleLike`: `await supabase.from('mural_likes').insert({...})`. Tratar erro de unique violation como "já curtiu hoje".
3. **Remover** `broadcastReady`, `broadcastRef`, canais broadcast antigos.
4. **Histórico visível para deslogados**: já está; segue igual.
5. **Header**: "Conversas das últimas 24h (N)" em vez de "deste turno", já que agora é persistido.

## Verificação
- Deslogado: vê contador, comentários e curtidas das últimas 24h.
- Logado sem reserva: marca presença ao clicar no CTA, comenta e curte.
- Comentário enviado por A aparece em B em até 1s via realtime.
- Após 24h+1min sem inserts novos, a UI não mostra mais o comentário antigo.

## Não muda
- Regra de ≥1 reserva para registrar oração (FAB / Checkin) — segue como está.
- Layout, tokens de design, demais áreas do app.
