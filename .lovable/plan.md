## Objetivo
Adicionar um botão central destacado (FAB) na barra inferior mobile com atalho rápido para **"Marcar como Orado"**, visível em todas as telas (exceto `/login`).

## Mudanças

### 1. `src/components/MobileTabBar.tsx` — reestruturar layout
- Mudar grid de `grid-cols-4` para `grid-cols-5`, com o slot central reservado ao FAB.
- Ordem dos itens: **Torre · Pedidos · [FAB] · Comunidade · Painel**.
- O FAB sai visualmente da barra (~24px acima), circular 56×56px, gradiente `bg-gradient-gold`, ícone `Flame`, sombra `shadow-glow`, ring sutil.
- Estado pressionado: `animate-scale-in` curto + toast de confirmação.
- Acessibilidade: `aria-label="Marcar como orado agora"`, foco visível, `min-h-[44px]`.

### 2. Lógica do atalho (no próprio `MobileTabBar.tsx`)
- Hook `useAuth()` para pegar `user`.
- Se **não logado** → redireciona para `/login`.
- Se logado:
  - Verifica se já existe `prayer_logs` hoje (mesma checagem do `Dashboard`: `gte("prayed_at", startOfDay)`).
  - Se já orou hoje → estado visual "concluído" (ícone `Check`, cor `flag-green`, glow verde) e toast "Você já orou hoje 🔥".
  - Senão → `insert` em `prayer_logs` com `slot_id: null` (atalho rápido, sem turno específico) + dispara `CustomEvent("prayer:flash-slot")` se houver slot ativo agora (opcional: detecta slot do horário atual).
- Toast de sucesso: "Oração registrada — Deus ouviu sua vigília 🔥".
- Janela de **desfazer 8s** opcional via toast com action button (mesma UX do Dashboard, mas simplificada).

### 3. Sincronização com `/dashboard` e `/torre`
- O `insert` em `prayer_logs` já é escutado via realtime nas páginas (`dashboard-slots` channel). Nenhuma mudança necessária ali.
- Disparar `window.dispatchEvent(new CustomEvent("prayer:logged"))` para que `Dashboard` recarregue se estiver montado.

### 4. Ajuste de espaçamento
- Adicionar `pb-24` (em vez de `pb-20` atual) ao container global mobile no `index.css`, para acomodar o FAB que sobressai.

## Detalhes técnicos

```text
┌─────────────────────────────────────────┐
│  Torre   Pedidos   [🔥]   Comun.  Painel│  ← grid-cols-5
│   ▪        ▪      ╱  ╲      ▪      ▪   │
└────────────────── │FAB│ ──────────────── │
                    ╲__╱  ← -translate-y-6, gradient-gold, shadow-glow
```

- FAB visual: `absolute -top-6 left-1/2 -translate-x-1/2 h-14 w-14 rounded-full bg-gradient-gold shadow-glow ring-4 ring-background`.
- Estado "orado hoje": troca para `bg-success/20 border border-success` + ícone `Check`.
- Loading: `disabled` + spinner inline.

## Fora de escopo
- Selecionar manualmente qual turno marcar (sempre usa "agora").
- Atalhos para outras ações (criar pedido, etc) — pode entrar numa segunda fase como long-press.
- Animação de partículas/confete na confirmação.
