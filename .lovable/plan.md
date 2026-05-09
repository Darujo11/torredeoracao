## Visão geral

Três pedidos. O segundo já existe em produção — vou apenas confirmar e propor um pequeno reforço de UX. Os outros dois são novos.

---

## ✅ Item 2 — "Eu orei por você" já está pronto

A página `/pedidos` já tem o botão **"🙏 Orei por você"** que registra suporte sem comentário, com feedback otimista, contagem e lista "Quem já orou". E na rodada anterior implementamos o `PrayerSupportListener` global que notifica em tempo real o autor do pedido quando alguém ora ("Maria está orando agora pelo seu pedido…"), com debounce de 4s.

**Polimento opcional sugerido (mínimo):**
- Substituir o emoji 🙏 do botão por ícone `Heart` lucide com fill no estado "já orou", mantendo o texto. Visual mais coerente com a notificação que o autor recebe.
- Adicionar microcopy de gratidão no toast de quem clica: "A oração subiu. Que o Pai te recompense." (já existe, manter).

Não vou refatorar nada além disso — o fluxo está sólido.

---

## 🆕 Item 1 — Mural "Quem está orando agora"

**O que é:** No turno atual da Torre, exibir avatares (com nome curto no hover) das pessoas que estão online e marcaram presença ativa de oração. Aparece em duas formas:

- **Bloco fixo no topo da página `/torre`**, logo acima do `OrphanSlotCallout`: "🟢 N intercessor(es) orando agora — [avatares empilhados]"
- **Tooltip no centro do `PrayerClock`** quando o slot atual está ativo

**Mecanismo:** Supabase Realtime **Presence** (não escreve no banco). Cada cliente que opta por entrar publica `{ user_id, name, avatar_url, slot_index, started_at }` no canal `presence:slot:{slot_index}`. Quando o slot vira (a cada 15min), o cliente sai do canal antigo e entra no novo.

**Permissão do usuário (importante):**
- Botão "🕯️ Estou orando agora" no card "Estado da Torre". Ao clicar:
  1. Pede confirmação rápida no primeiro uso: *"Quer aparecer no mural ao vivo? Outros intercessores verão seu nome e avatar enquanto você ora."*
  2. Salva preferência em `localStorage` (`presence:opt-in: 'true' | 'false'`).
  3. Entra no canal de presença do slot atual e mantém por 15min, depois sai automaticamente.
- Botão **"Sair do mural"** durante a sessão.
- Sem opt-in, o usuário **vê** o mural mas não aparece nele. Privacidade por padrão.

**UI do mural:**
```
┌──────────────────────────────────────────┐
│ ● 4 orando agora · 03:15 – 03:30         │
│ [😊][🙂][🌟][🕊️]  +0                     │
│ "Estamos juntos sobre os muros."         │
└──────────────────────────────────────────┘
```
- Borda `border-flag-green/40`, fundo `bg-flag-green/8`, ponto verde pulsando.
- Avatares em `Avatar` shadcn empilhados com `-ml-2`.
- Some quando o slot atual tem 0 presentes (não criar pressão negativa).

**Anti-fantasma:** Realtime Presence já lida com disconnects via heartbeat. Adicionar timeout de 17min como segurança caso a aba fique aberta sem foco.

---

## 🆕 Item 3 — Duplas / Parceiros de Vigília

**Modelo de dados (migration nova):**

```sql
create table public.prayer_partnerships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references auth.users(id) on delete cascade,
  partner_id   uuid not null references auth.users(id) on delete cascade,
  status text not null check (status in ('pending','active','ended')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  ended_at timestamptz,
  unique (requester_id, partner_id)
);
-- índice para busca rápida "quem é meu parceiro ativo"
create index on public.prayer_partnerships (partner_id, status);
create index on public.prayer_partnerships (requester_id, status);
```

Por simplicidade, **uma dupla por usuário** (constraint via consulta na app + alerta amigável). Pode evoluir para grupos depois.

**RLS:**
- `select`: usuário vê parcerias em que é requester ou partner.
- `insert`: só como `requester_id = auth.uid()`.
- `update`: só o `partner_id` aceita/recusa; `requester_id` ou `partner_id` encerra.

**Realtime:** publicar `prayer_partnerships` para a aba do convidado receber o convite na hora.

**Fluxo de convite:**
1. Em `/perfil`, nova seção **"Parceiro de oração"**:
   - Sem parceiro: campo de busca por nome/e-mail (autocomplete sobre `profiles`) → botão **"Convidar como parceiro"**.
   - Convite enviado: estado "Aguardando resposta de X".
   - Convite recebido: card com **"Aceitar"** / **"Recusar"**.
   - Parceria ativa: mostra avatar do parceiro, dias caminhando juntos, status de oração de hoje (✓ ou •), botão **"Encerrar parceria"** com confirmação.
2. Toast realtime quando convite chega: *"João quer ser seu parceiro de oração."* com ações **Aceitar/Recusar**.

**Sistema de "amigo da academia":**

Reaproveita a tabela existente `prayer_logs` (já tem `user_id` e `prayed_at`).

- **Lembrete suave (passivo, sem cron):** quando o usuário abre o app em qualquer página, um hook `usePartnerNudge` faz uma checagem leve:
  - Busca parceiro ativo.
  - Verifica `prayer_logs` de hoje (timezone do usuário, fuso já está no profile).
  - Se **parceiro orou hoje E eu não orei**: mostra um toast âmbar discreto, no máximo 1x por dia (chave `nudge:YYYY-MM-DD`):
    > *"João já orou hoje. Caminham juntos — o que acha de subir à Torre agora?"*
    com botão **"Ir para a Torre"**.
  - Se **eu orei e parceiro não**: opcional, oferecer botão pequeno no Dashboard "Encorajar João" → envia toast simples para o parceiro via canal realtime broadcast (não persiste). Texto: *"Maria está orando por você. Vamos juntos?"*

- **Realtime ao orar:** quando um parceiro insere `prayer_logs`, o outro (se online) recebe um toast: *"João acabou de orar. 🔥 Vocês estão na 5ª manhã consecutiva juntos."* (a contagem de "manhãs juntos" é client-side via interseção dos dias).

**Sem spam:**
- Máximo 1 nudge passivo por dia.
- Toasts realtime de "parceiro orou" apenas se o parceiro ainda não orou hoje (informativo, não persuasivo, se você já orou).
- Sem e-mail/push nesta versão — tudo dentro da app.

**Seção no Dashboard:**
Card pequeno "Caminhada com [Nome do parceiro]":
- Avatar + nome
- Status do dia: "✓ Vocês dois oraram hoje" / "● Você orou — falta João" / "○ Hora de orar — João já foi"
- Sequência conjunta: "5 dias consecutivos juntos"

---

## Arquivos afetados

```text
supabase/migrations/<ts>_prayer_partnerships.sql       (novo)

src/lib/presence.ts                                    (novo, helpers do canal)
src/lib/partnerships.ts                                (novo, queries + nudge logic)

src/components/PrayingNowMural.tsx                     (novo, item 1)
src/components/PartnerCard.tsx                         (novo, dashboard)
src/components/PartnerInviteSection.tsx                (novo, perfil)
src/components/PartnerNudgeListener.tsx                (novo, global)

src/pages/Torre.tsx                                    (insere PrayingNowMural + botão opt-in)
src/pages/Perfil.tsx                                   (insere PartnerInviteSection)
src/pages/Dashboard.tsx                                (insere PartnerCard)
src/App.tsx                                            (monta PartnerNudgeListener)

src/pages/Pedidos.tsx                                  (Heart icon no botão — opcional)
```

## Decisões técnicas

- **Presence ≠ persistência:** o mural ao vivo não grava nada; sai do ar quando o usuário fecha a aba. Logs reais continuam em `prayer_logs`.
- **Sem cron / sem edge function:** lembrete do parceiro é client-side ao abrir o app. Simples, suficiente para o "amigo da academia".
- **Privacidade:** mural exige opt-in explícito. Parceria exige aceite.
- **Uma parceria por usuário** nesta v1; arquitetura permite N depois.
- **Realtime channels novos:** `presence:slot:{idx}` (presence) e `partner:{user_id}` (broadcast para encorajamento).
