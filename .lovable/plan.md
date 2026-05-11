# Duração de turno configurável pelo admin

Hoje a duração de 15 minutos está hardcoded em vários lugares (banco com 96 linhas fixas, `formatSlotTime`, `currentSlotIndex`, `PrayerClock`, cache de versículo, etc.). Vamos centralizar isso e permitir que o admin altere via painel.

## Banco (migration)

1. Nova tabela `prayer_settings` (singleton, 1 linha):
   - `id` (pk fixa, ex.: `'global'`)
   - `slot_duration_minutes int not null default 15` (constraint: divisor de 1440, entre 5 e 240)
   - `updated_at`, `updated_by`
   - RLS: leitura pública; update apenas para `has_role(uid, 'admin')`.
2. Função `public.reset_prayer_slots(new_duration int)` (SECURITY DEFINER, só admin):
   - Valida que `1440 % new_duration = 0`.
   - `DELETE FROM slot_reservations;`
   - `DELETE FROM prayer_slots;`
   - Recria `1440 / new_duration` linhas com `slot_index` e `start_minutes = i * new_duration`.
   - Atualiza `prayer_settings.slot_duration_minutes`.
3. Realtime habilitado em `prayer_settings`.

## Frontend

1. **`src/lib/prayer-settings.ts`** (novo):
   - `useSlotDuration()`: hook que lê `prayer_settings`, escuta realtime e devolve `{ duration, loading }`. Default 15 enquanto carrega.
2. **`src/lib/prayer-data.ts`**:
   - `formatSlotTime(startMinutes, duration)` recebe duração.
   - `currentSlotIndex(duration)` recebe duração.
   - `fetchSlotsWithReservations()` continua lendo o banco (já é dinâmico pelo número de linhas) — só remover o fallback fixo de 96 ou torná-lo dependente da duração.
   - Nova função `updatePrayerSlotDuration(newDuration)` que chama o RPC `reset_prayer_slots`.
3. **`src/components/PrayerClock.tsx`**: receber `duration` por prop; calcular `slotsCount = 1440/duration`; ajustar geometria, label central e tamanho da fonte do nome no setor (menor quando há muitos slots, maior quando há poucos).
4. **Consumidores** (`Torre`, `Admin`, `Checkin`, `OrphanSlotCallout`, `PrayingNowMural`, etc.): usar `useSlotDuration()` e passar para as funções utilitárias.
5. **`src/pages/Admin.tsx`**: novo card "Duração dos turnos":
   - Input numérico + botão "Aplicar".
   - Lista sugerida (chips): 10, 15, 20, 30, 60.
   - Validação client-side: inteiro, 5–240, divisor de 1440.
   - `AlertDialog` de confirmação avisando que **todas as reservas atuais serão apagadas** e os turnos recriados.
   - Toast de sucesso, refresh dos slots.

## Observações técnicas

- O cache de versículo (`use-current-verse.ts`) usa `SLOT_MS = 15min` próprio — **não** vinculamos à duração da Torre (são conceitos diferentes). Mantém como está.
- Streak / logs de oração não dependem da duração, então não precisam mudar.
- Como apagamos `slot_reservations`, os usuários que tinham turno fixo precisarão reservar de novo — o aviso no dialog deixa isso claro.
