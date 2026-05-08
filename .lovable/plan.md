## Objetivo

Em cada pedido na página `/pedidos`, ao clicar "Estou orando", mostrar uma lista crescente com os nomes das pessoas que clicaram (incluindo o usuário atual ao apoiar).

## Plano

### 1. `src/lib/prayer-data.ts`

- Estender a interface `PrayerRequest` com `supporterNames: string[]` (lista ordenada do mais recente para o mais antigo).
- Em `fetchPrayerRequests`:
  - Trocar o `select("request_id")` em `request_supporters` por `select("request_id, user_id, created_at")` ordenado por `created_at desc`.
  - Coletar todos os `user_id` dos apoiadores, juntar com os `author_id` já buscados e fazer **uma única** consulta a `profiles(id, full_name)`.
  - Para cada request, montar `supporterNames` mapeando `user_id → full_name` (fallback "Intercessor" se vazio ou se parecer com telefone — mesma regra usada no Header).
  - Manter `supporters: number` como `supporterNames.length` para compatibilidade.

### 2. `src/pages/Pedidos.tsx`

- Atualizar otimisticamente ao clicar "Estou orando":
  - Antes do `await supportRequest`, atualizar o estado local: adicionar o nome do usuário atual (vindo de `profiles.full_name` carregado na página) no início de `supporterNames` e incrementar `supporters`, evitando duplicar se já estiver na lista.
  - Ao retornar do `supportRequest`, chamar `load()` para reconciliar com o servidor (em vez do `load()` atual já existente).
- Renderizar abaixo do botão (apenas se `supporterNames.length > 0`):
  - Texto pequeno: "Orando agora:" seguido de chips/pílulas com cada nome (`glass`, `text-xs`, `rounded-full`, padding pequeno).
  - Layout `flex flex-wrap gap-1.5 mt-3`.
  - Truncar cada nome para o primeiro nome + sobrenome inicial (ex: "Maria S."), título completo no `title` do elemento.
  - Se passar de 12 chips, mostrar os 12 mais recentes + "+N".
- Buscar `full_name` do usuário atual uma vez no `useEffect` (consulta `profiles` por `user.id`) para usar na atualização otimista.

### 3. Realtime (opcional, escopo desta tarefa)

- Adicionar uma assinatura `supabase.channel` em `request_supporters` (insert) que dispara `load()` ao receber qualquer evento, para que outros usuários vejam novos nomes aparecendo em tempo real. A tabela já está com RLS de leitura pública; basta garantir que está na publicação `supabase_realtime` (verificar; se não estiver, instruir o usuário a rodar `alter publication supabase_realtime add table public.request_supporters`, mas não bloqueia a feature — sem realtime ela ainda funciona após F5 / após o próprio clique).

### Fora de escopo

- Avatares dos apoiadores (apenas nomes em chips).
- Permitir desfazer ("não estou mais orando").
- Anonimato dos apoiadores.

### Detalhes técnicos

- Reaproveitar o helper `looksLikePhone` (mesmo critério usado no Header/Perfil) inline em `prayer-data.ts` para sanitizar nomes antes de enviar ao componente.
- Sem mudança de schema. Apenas SELECT extra de colunas que já existem.
