# Permitir marcar oração a qualquer hora, exigindo ≥1 slot reservado

## Situação atual
`Checkin.checkin()` e `MobileTabBar.handleQuickPray()` já registram a oração a qualquer momento (anexam ao slot do horário atual ou um fallback). **Não há regra de tempo a remover.** Falta apenas exigir que o usuário tenha reservado pelo menos 1 turno antes.

## Mudanças

### 1. Helper compartilhado em `src/lib/prayer-data.ts`
```ts
export async function userHasAnyReservation(userId: string): Promise<boolean> {
  const { count } = await supabase
    .from("slot_reservations")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);
  return (count ?? 0) > 0;
}
```

### 2. `src/components/MobileTabBar.tsx`
- Em `handleQuickPray`, antes do insert em `prayer_logs`:
  - Chamar `userHasAnyReservation(user.id)`.
  - Se `false`: `toast.info("Reserve um turno antes de marcar sua oração", { description: "Escolha pelo menos 1 horário na agenda da Torre.", action: { label: "Ir à agenda", onClick: () => navigate("/torre#agenda") } })` e `setMarking(false); return;`.
- Cache leve por sessão: `useState<boolean | null>(null)` chamado `hasReservation`, populado junto com `checkToday()`. Botão FAB fica com `opacity-60` e abre o mesmo toast quando `hasReservation === false`.

### 3. `src/pages/Checkin.tsx`
- Mesmo helper na função `checkin()`. Se `false`, toast com ação "Ir à agenda" → `navigate("/torre#agenda")`.
- Em `load()`, popular `hasReservation` para desabilitar o botão "Acendi minha chama hoje" e mostrar mensagem alternativa: "Reserve pelo menos 1 turno na agenda antes de marcar sua oração."

### 4. Mensagem do mural (já implementado) continua igual — não muda.

## Não muda
- Schema, RLS, presença, mural, lógica de horário do log.
- Marcação continua permitida em qualquer horário; apenas adiciona a precondição de ter reservado.

## Verificação
- Usuário sem reservas: FAB e botão de check-in mostram toast pedindo reserva.
- Usuário com ≥1 reserva: registra normalmente em qualquer horário.
