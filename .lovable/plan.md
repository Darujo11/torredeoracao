# Mural sempre visível, com curtidas e comentários abertos

## Problema
Hoje, quando ninguém marcou presença ainda (`total === 0 && !iAmIn`), o `PrayingNowMural` renderiza só uma faixa enxuta com a mensagem "Ninguém está marcando presença agora". Nesse estado, o coração de amém e o toggle de "Conversas deste turno" não aparecem — então quem ainda não orou (ou ainda não tem presença no mural) não vê nem curte nem lê comentários.

## Mudança em `src/components/PrayingNowMural.tsx`

1. **Remover o branch `isEmpty`** que retorna a UI reduzida. O componente sempre renderiza o layout completo (contador, likes, avatares, toggle de conversas, lista de comentários, input).
2. **Quando `total === 0`**, ajustar:
   - O texto do contador vira "Ninguém marcando presença agora" (em vez de "0 intercessor orando agora").
   - A faixa de avatares é omitida (já é hoje quando `total > 0`).
   - O ponto verde animado fica em opacidade reduzida para sinalizar "aguardando".
3. **Likes e comentários** continuam abertos a qualquer usuário logado, sem mudar regra (sem login → toast pedindo login).
4. **CTA "Estou orando agora"** continua igual: visível pra todos, exige login + ser dono do slot atual.
5. **Estilo do card**: usar a borda/sombra cheias mesmo quando `total === 0`, para o card não "encolher" visualmente.

## Não muda
- Regra de quem entra no mural (dono do slot atual).
- Restrição de marcar oração (≥1 reserva).
- Schema, RLS, broadcast, presença.

## Verificação
- Usuário deslogado: vê contador, likes (clicável → toast pede login), abre conversas e lê comentários, vê mensagem "Faça login para curtir e comentar".
- Usuário logado sem ter orado: igual acima, mas pode curtir e comentar.
- Quando alguém entra no mural: avatares aparecem normalmente.
