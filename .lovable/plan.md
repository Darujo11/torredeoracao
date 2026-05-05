# Torre 24h: ver intercessores de outros usuários

## Causa
`fetchSlotsWithReservations` faz `slot_reservations.select(... profiles(full_name))` com join embutido. Sem FK reconhecida pelo PostgREST, a query falha ou os nomes vêm vazios — e por RLS dos `profiles` outros usuários não são lidos junto.

## Mudanças

### `src/lib/prayer-data.ts` — `fetchSlotsWithReservations`
- Remover join embutido `profiles(full_name)`
- Buscar `slot_reservations` (id, slot_id, user_id)
- Buscar nomes dos intercessores em uma única consulta `profiles.select("id, full_name").in("id", userIds)`
- Montar mapa `user_id → nome` e mesclar nas reservas
- Logar erros no console para diagnóstico

## Pré-requisito de RLS
Para que qualquer usuário logado veja TODOS os intercessores, precisam existir as policies:

- `prayer_slots`: SELECT para `authenticated` (já implícito, sem user_id)
- `slot_reservations`: SELECT para `authenticated` (todos podem ver quem reservou)
- `profiles`: SELECT para `authenticated` (ler nome e avatar de qualquer usuário)
- `slot_reservations`: INSERT com `auth.uid() = user_id`

Se hoje os `profiles` só permitem ver o próprio perfil, vou adicionar uma policy que permita a usuários autenticados lerem `id`, `full_name` e `avatar_url` de qualquer perfil (campos públicos/comunidade). Caso o usuário prefira manter privacidade, podemos criar uma view pública apenas com nome.

Após o ajuste eu verifico no console e confirmo.