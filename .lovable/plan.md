## Corrigir erro de build em `src/pages/Index.tsx`

O arquivo ainda importa `generateSlots`, removido na migração para Supabase.

### Mudanças em `src/pages/Index.tsx`

- Substituir import `generateSlots` por `fetchSlotsWithReservations` + tipo `PrayerSlot`.
- Substituir `useMemo` por `useState` + `useEffect` (função agora é async).
- Tratar erro silenciosamente (lista vazia) caso o Supabase ainda não tenha o schema rodado.

```tsx
import { fetchSlotsWithReservations, verseOfDay, type PrayerSlot } from "@/lib/prayer-data";
import { useEffect, useState } from "react";

const [slots, setSlots] = useState<PrayerSlot[]>([]);
useEffect(() => {
  fetchSlotsWithReservations().then(setSlots).catch(() => setSlots([]));
}, []);
```

Resto do componente permanece inalterado.