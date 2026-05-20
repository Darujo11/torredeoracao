-- Remove reservas duplicadas (mesmo slot + mesmo usuário) mantendo apenas a mais antiga
delete from public.slot_reservations sr
using public.slot_reservations sr2
where sr.slot_id = sr2.slot_id
  and sr.user_id = sr2.user_id
  and coalesce(sr.weekday, -1) = coalesce(sr2.weekday, -1)
  and sr.created_at > sr2.created_at;

-- Índice único parcial: impede que o mesmo usuário reserve o mesmo slot mais de uma vez
-- quando weekday é NULL (caso usado pelo app — reserva recorrente "todos os dias").
create unique index if not exists slot_reservations_user_slot_unique
  on public.slot_reservations (slot_id, user_id)
  where weekday is null;
