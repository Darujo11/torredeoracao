## Objetivo

Quando o usuário abrir o app **dentro do horário em que ele está escalado** para orar, mostrar um aviso celebrativo do tipo:

> 🔥 **Maria acabou de passar o bastão pra você.**
> Em 15 min, você entrega para **João**.

Isso reforça o senso de revezamento sagrado e responsabilidade.

## Onde aparece

Um **banner** no topo do `Dashboard` (acima do card "Seu próximo turno"), só quando:
- usuário está logado;
- o slot atual (`currentSlotIndex()`) pertence a ele (existe uma `slot_reservations` do user para o `prayer_slots.slot_index = atual`);
- ainda não foi dispensado nesta sessão (botão X).

Se o usuário não estiver no próprio turno agora, o banner não aparece.

## Conteúdo do banner

- Linha 1 (forte): nome do **intercessor anterior** (slot anterior, com wrap 0↔95) + frase "acabou de passar o bastão pra você".
- Linha 2 (sutil): "Em ~Xmin você entrega para **<próximo>**." onde X = minutos restantes do slot atual.
- Se o slot anterior estava vago: "Você abre essa vigília. Que privilégio."
- Se o próximo está vago: "Depois de você, ninguém está escalado — convide alguém após orar."
- Botão "×" para fechar (estado local na sessão).

Visual: glass card com gradiente sutil (`bg-gradient-gold/10`), ícone `Flame` animado (`animate-flicker`), nome em `text-gold`, animação de entrada `animate-fade-in`.

## Mudanças

### 1. `src/lib/prayer-data.ts` — nova função

```ts
export interface BatonInfo {
  previous: { name: string; slotIndex: number } | null; // null = slot vago
  next: { name: string; slotIndex: number } | null;
  minutesLeftInCurrentSlot: number;
}

export async function fetchBatonForUser(userId: string): Promise<BatonInfo | null>;
```

Lógica:
1. `nowIdx = currentSlotIndex()`.
2. Buscar `prayer_slots` com `slot_index in (prevIdx, nowIdx, nextIdx)` (com wrap 0↔95).
3. Verificar se `slot_reservations` do user inclui o `id` do slot atual; se não, retorna `null`.
4. Buscar reservas + profiles dos slots `prev`/`next`, pegar o primeiro `full_name` (ou "Intercessor" como fallback). Se sem reservas → `null` no respectivo lado.
5. `minutesLeftInCurrentSlot = 15 - (minutosDoDia % 15)`.

### 2. `src/components/BatonBanner.tsx` — novo componente

- Recebe `BatonInfo` e renderiza as duas linhas + botão fechar.
- Internamente um `useState` para `dismissed`.

### 3. `src/pages/Dashboard.tsx` — integrar

- Novo state `baton: BatonInfo | null` carregado dentro de `loadAll()` via `fetchBatonForUser(user.id)`.
- Recalcular o banner também quando o slot virar (já existe `setNowIndex` em outras telas; no Dashboard adicionamos um `setInterval` leve de 30s só para rechamar `fetchBatonForUser` se quiser — opcional, MVP só carrega no mount).
- Renderizar `<BatonBanner info={baton} />` logo abaixo do título "Seu painel de vigília" e acima do card "Seu próximo turno". O componente só renderiza algo se `info` não for null.

## Detalhes técnicos

- Wrap de índice: `prevIdx = (now + 95) % 96`, `nextIdx = (now + 1) % 96`.
- Privacidade: usar `full_name` do `profiles`; se `is_anonymous`/sem nome, mostrar "Um irmão" / "Uma irmã" (sem detecção de gênero por enquanto — usar "Um(a) intercessor(a)" para ficar neutro).
- O banner aparece tanto se o usuário já marcou como orado quanto se ainda não — a "passagem do bastão" é sobre o turno em si, não o log.
- O `dismissed` é só para a sessão (não persiste).

## Fora do escopo

- Notificação push / som ao iniciar o turno.
- Aviso semelhante para o próximo intercessor ("é sua vez em 5min").
- Animação 3D / confete.
