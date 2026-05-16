## Mural: aumentar para 3000 caracteres

**1. `src/components/admin/AnnouncementManager.tsx`**
- `messageSchema`: `.max(2000, ...)` → `.max(3000, "Máximo 3000 caracteres")`.
- Dois `<Textarea maxLength={2000}>` → `maxLength={3000}`.
- Contador `/2000` → `/3000`.

**2. Novo SQL `supabase/_pending_apply/2026_05_16_admin_announcements_3000.sql`:**
```sql
alter table public.admin_announcements
  drop constraint if exists admin_announcements_message_check;
alter table public.admin_announcements
  add constraint admin_announcements_message_check
  check (char_length(message) between 1 and 3000);
```
Usuário precisa rodar no SQL Editor.