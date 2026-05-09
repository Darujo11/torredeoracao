## Objetivo
Quando um usuário **A** clica "🙏 Orei por você" em um pedido publicado pelo usuário **B**, o **B** recebe uma notificação em tempo real ("Maria está orando agora pelo seu pedido 'Cura do meu pai'"). Reciprocidade emocional → o autor sente o impacto e tende a retribuir.

## 1. Backend (migration)

Habilitar realtime na tabela `request_supporters` (hoje não está na publicação `supabase_realtime`):

```sql
alter table public.request_supporters replica identity full;
alter publication supabase_realtime add table public.request_supporters;
```

Não precisa criar tabela nova de notificações — usamos a própria inserção em `request_supporters` como gatilho. Pedidos anônimos (`author_id is null`) ficam de fora naturalmente.

## 2. Componente: `PrayerSupportListener`

Novo arquivo `src/components/PrayerSupportListener.tsx`, montado no `App.tsx` ao lado do `MobilizationListener` (só renderiza se houver `user`).

**Fluxo**

1. Ao montar, busca os IDs dos pedidos do usuário logado:
   ```ts
   supabase.from("prayer_requests")
     .select("id, title")
     .eq("author_id", user.id)
     .eq("is_anonymous", false)
   ```
   Guarda em um `Map<requestId, title>`.

2. Inscreve canal realtime `prayer-support-listener` em `INSERT` na tabela `request_supporters`.

3. No callback:
   - Ignora eventos com `created_at < mountedAt - 5s` (igual aos outros listeners).
   - Ignora se `user_id === user.id` (auto-suporte).
   - Verifica se `request_id` está no Map; se não, ignora.
   - Busca o nome do supporter via `profiles` (com mesmo tratamento "looksLikePhone" do `prayer-data.ts` para cair no fallback "Intercessor(a)").
   - Dispara `toast`:
     - Título: `"{Nome} está orando agora pelo seu pedido"`
     - Descrição: `"{título do pedido}"` em itálico
     - Ícone: `Heart` dourado, `duration: 10000`
     - Ação opcional "Ver pedido" → `navigate("/pedidos")`

4. Também escuta `INSERT` em `prayer_requests` filtrado por `author_id = user.id` para atualizar o Map dinamicamente quando o usuário publicar um pedido novo na mesma sessão.

5. Cleanup: `supabase.removeChannel(channel)` no unmount e quando `user.id` muda.

## 3. Anti-spam / agrupamento

Para evitar enxurrada quando muitos oram em sequência:

- Debounce por `request_id`: agrega novos supporters em janela de 4s e dispara um único toast quando a janela fecha. Se houver 1 nome → "X está orando agora…"; se houver 2+ → "X e mais N pessoas estão orando pelo seu pedido…".
- Limite global: no máximo 1 toast a cada 2s (fila simples).

## 4. Reaproveitar para o `PrayerEcho`

O `PrayerEchoCard` já mostra "quem orou pelos meus pedidos hoje". Como agora os eventos chegam em tempo real, o card fica desatualizado. Pequeno ajuste: dispara um `window.dispatchEvent(new CustomEvent("prayer:echo-refresh"))` no listener; o `PrayerEchoCard` escuta e refaz `fetchPrayerEcho`. Mantém UX coerente sem reload manual.

## Arquivos afetados

```text
supabase/migrations/<timestamp>_realtime_request_supporters.sql   (novo)
src/components/PrayerSupportListener.tsx                          (novo)
src/App.tsx                                                       (montar listener)
src/components/PrayerEchoCard.tsx                                 (escutar evento de refresh)
```

## Detalhes técnicos

- Não cria tabela de notificações persistentes; tudo é toast em tempo real durante a sessão. O "histórico" do dia já existe no `PrayerEchoCard`.
- RLS atual já permite `select` público em `request_supporters`, então qualquer usuário autenticado consegue receber o evento via realtime.
- Pedidos anônimos não geram notificação porque `author_id` é nulo — comportamento desejado (preserva anonimato do autor).
- Sem novos secrets, sem edge function — pura assinatura realtime client-side.
