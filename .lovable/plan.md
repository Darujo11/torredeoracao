# Limpar todas as reservas de turnos

## Objetivo
Deixar todos os turnos vagos, removendo todas as reservas atuais — sem alterar a grade (slots continuam existindo, só ficam sem intercessor).

## O que vai ser feito
Criar uma migration que executa:

```sql
delete from public.slot_reservations;
```

Apenas as reservas são apagadas. Os turnos (`prayer_slots`), perfis, logs de oração, pedidos etc. **não** são tocados.

## Arquivos
- Nova migration: `supabase/migrations/<timestamp>_clear_slot_reservations.sql`

## Efeito esperado
- Na Torre, todos os 96 (ou N) blocos passam a aparecer como "Vago".
- Realtime já está ouvindo `slot_reservations` — a UI atualiza sozinha em quem estiver com a página aberta.
- Usuários podem reservar novamente normalmente.

## Atenção
Esta ação é **destrutiva e irreversível** (não há backup automático das reservas). Confirme antes de executar.
