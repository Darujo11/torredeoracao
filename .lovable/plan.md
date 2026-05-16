## Mural: aumentar limite para 2000 caracteres

**1. `src/components/admin/AnnouncementManager.tsx`**
- `messageSchema`: `.max(1500, ...)` → `.max(2000, "Máximo 2000 caracteres")`.
- Os dois `<Textarea maxLength={1500}>` → `maxLength={2000}`.
- Contador `{draft.length}/1500` → `/2000`.

**2. Migração SQL** — novo arquivo `supabase/_pending_apply/2026_05_16_admin_announcements_2000.sql`:
```sql
alter table public.admin_announcements
  drop constraint if exists admin_announcements_message_check;
alter table public.admin_announcements
  add constraint admin_announcements_message_check
  check (char_length(message) between 1 and 2000);
```
Será aplicada via migration (schema change).

Sem outras alterações.