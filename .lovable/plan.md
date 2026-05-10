# Mural ao vivo: entrar mais fácil + curtidas/comentários efêmeros

## Objetivo
No card "Quem está orando agora" (PrayingNowMural), tornar o botão de entrar mais visível quando já há gente, e permitir que qualquer usuário logado curta e comente dentro do mural durante o slot atual de 15min. Tudo efêmero (sem banco), via Supabase Realtime broadcast — some quando o slot vira.

## Mudanças

### 1. Botão "Entrar" mais destacado (`src/components/PrayingNowMural.tsx`)
- Quando há intercessores e o usuário ainda não entrou, promover o botão de `outline` ghost para um CTA cheio (`bg-flag-green text-background`) com ícone Flame e leve pulse, alinhado à direita do header do card.
- Em mobile (<480px), mover o CTA para uma linha própria abaixo da contagem, ocupando largura total, para não competir com o texto.
- Manter o estado "Sair do mural" discreto como hoje.

### 2. Curtidas efêmeras do slot
- Novo canal `mural:slot:{slotIdx}` (broadcast) ouvido por todos os logados que abrem a Torre.
- Botão coração ao lado do contador de presentes mostra total de "amém" do slot atual.
- Ao clicar: envia broadcast `{type:'like', userId}`. Cada userId conta uma vez (Set local). Estado zera quando `slotIdx` muda.
- Disponível para qualquer usuário logado, esteja ou não no mural. Visitantes deslogados veem o número mas o botão pede login (toast).

### 3. Comentários efêmeros do slot
- Lista colapsável "Conversas deste turno (N)" abaixo dos avatares, abre/fecha com chevron.
- Quando aberto: lista de balões com avatar+nome+texto+timestamp relativo, ordem cronológica, scroll interno limitado a ~240px.
- Input simples (Input + botão enviar) no rodapé do mural, visível apenas para logados. Limite 240 chars, validado com zod (`z.string().trim().min(1).max(240)`).
- Envio: broadcast `{type:'comment', id, userId, name, avatar_url, text, ts}`. Mensagens vivem só na memória dos clientes conectados; quem entra depois vê apenas o que chegou após sua subscription (aceitável por serem efêmeras).
- Mudança de slot limpa a lista.

### 4. Estado vazio
- Manter a mensagem "Ninguém está marcando presença agora" quando total=0 e !iAmIn, mas com o mesmo CTA destacado.

## Detalhes técnicos
- Tudo dentro de `PrayingNowMural.tsx`; nenhum arquivo novo, nenhuma migração.
- Reaproveitar perfil já carregado (`profile.name`, `profile.avatar_url`) para autoria de likes/comments.
- Anti-spam leve: cooldown de 1s entre comentários por aba; like é toggle local mas só conta 1 por userId no slot.
- Acessibilidade: `aria-pressed` no botão de like, `aria-expanded` no toggle de comentários, `aria-live="polite"` no contador de presentes.
- Cores e bordas seguem tokens existentes (`flag-green`, `glass`); sem cores hardcoded.
- Sem dependências novas (zod já está no projeto).

## Fora do escopo
- Persistência de likes/comentários (usuário escolheu efêmero).
- Moderação/denúncia dentro do mural (se necessário, futuro).
- Mudanças no `Torre.tsx` ou em outros cards.
