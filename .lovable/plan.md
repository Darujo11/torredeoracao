## Objetivo
Adicionar no `Header` (visível só para usuário logado) um indicador de **chama + contador de sequência**:
- Chama **apagada** (cinza/opaca) se ainda não orou hoje.
- Chama **acesa** (gradiente dourado, glow, flicker) quando marcou como orado hoje.
- Animação de "ignição" no momento da transição apagada → acesa.
- Contador `Nd` ao lado, refletindo a streak (já calculada por `fetchUserStreak`).
- Reset automático: a função `fetchUserStreak` já zera quando há gap de dias; só recarregamos no foco da janela.

## Componente novo: `src/components/StreakFlame.tsx`
- Usa `useAuth()`. Se não logado, não renderiza nada.
- Estado: `prayedToday: boolean`, `streak: number`, `igniting: boolean`.
- `loadStatus()`:
  - `prayer_logs count` com `gte("prayed_at", startOfDay)` → `prayedToday`.
  - `fetchUserStreak(user.id)` → `streak`.
- Listeners:
  - `window.addEventListener("prayer:logged", ...)` → recarrega; se passar de `false` → `true`, dispara `igniting=true` por 1.2s.
  - `visibilitychange` (volta ao foco) → recarrega (cobre virada de meia-noite).
  - Intervalo leve de 60s para detectar virada do dia automaticamente.
- Visual:
  - Wrapper `inline-flex items-center gap-1.5 px-2 py-1 rounded-full border` — borda `border-secondary/40` quando acesa, `border-border/40` quando apagada.
  - Ícone `Flame`:
    - Apagada: `text-muted-foreground/60`, sem animação.
    - Acesa: `text-secondary animate-flicker drop-shadow-[0_0_8px_hsl(var(--secondary)/0.7)]`.
    - Durante `igniting`: classe extra `animate-scale-in` + um `span` absoluto com `animate-ping bg-secondary/50 rounded-full` para "fagulha".
  - Número: `text-sm font-semibold tabular-nums`. Cor dourada se `streak>0`, muted se 0. Sufixo `d` pequeno.
  - `title`/`aria-label`: "Sequência de N dias — orou hoje" / "Marque sua oração para acender a chama".
- Tooltip opcional via `title` simples (mantém leve).

## Integração: `src/components/Header.tsx`
- Importar `StreakFlame` e renderizar **antes do Avatar** (à esquerda dele):
  ```tsx
  {user && <StreakFlame />}
  <DropdownMenu>...</DropdownMenu>
  ```
- Visível tanto em mobile quanto desktop (compacto: só ícone + número).

## Sincronização com FAB e Dashboard
- O FAB já dispara `window.dispatchEvent(new CustomEvent("prayer:logged"))` ao marcar/desfazer. ✅
- Adicionar o mesmo dispatch no `Dashboard.tsx` (`markAsPrayed` e `undoMarkAsPrayed`) para que a chama acenda/apague em tempo real lá também. (1 linha em cada handler.)

## Animação de ignição (sem mudar tailwind.config)
Usa apenas classes existentes: `animate-scale-in` (200ms) + `animate-ping` num overlay. Para um toque extra, adicionar no `index.css` um keyframe simples `ignite`:
```css
@keyframes ignite {
  0% { transform: scale(0.6) rotate(-8deg); opacity: 0; filter: blur(4px); }
  60% { transform: scale(1.25) rotate(4deg); opacity: 1; filter: blur(0); }
  100% { transform: scale(1) rotate(0); opacity: 1; }
}
.animate-ignite { animation: ignite 700ms cubic-bezier(.2,.8,.2,1); }
```
Aplicar `.animate-ignite` no ícone enquanto `igniting=true`.

## Fora de escopo
- Mostrar histórico/calendário da sequência (já existe no Dashboard).
- Notificações push para lembrar de orar.
- Animação ao "perder a chama" (streak → 0).
