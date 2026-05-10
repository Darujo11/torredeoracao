## Plano: Garantir que admin apague tudo

A maior parte já foi feita no turn anterior. Falta só fechar lacunas.

### O que já está pronto (verificado no código)
- **Comunidade** (`Comunidade.tsx`): admin já vê "Apagar" em posts (`canDelete = isMine || isAdmin`) e em comentários (`mineC || isAdmin`).
- **Pedidos** (`PedidoCard.tsx`): admin vê botão de lixeira no header do pedido + pode apagar qualquer comentário.
- **Mural global de avisos** (`AnnouncementManager`): admin já edita/apaga em `/admin`.
- **RLS no banco**: políticas `Admins can delete any comment` em `prayer_request_comments`, `mural_messages admin delete`, e as políticas `author or admin` em `community_posts`/`community_comments`/`prayer_requests` já cobrem.

### O que falta

1. **Mural ao vivo** (`PrayingNowMural.tsx`): hoje o componente só apresenta as mensagens, sem botão de apagar para ninguém. Vou adicionar um botão de lixeira (visível somente para admin via `useUserRole`) em cada item da lista, com confirmação leve. Handler chama `supabase.from("mural_messages").delete().eq("id", c.id)` — a RLS já permite.

2. **Pré-requisito**: o usuário precisa rodar o SQL enviado na mensagem anterior no Lovable Cloud → SQL editor (cria as tabelas e a policy `mural_messages admin delete`). Sem isso, o botão pode até aparecer mas o delete será negado.

### Fora de escopo
- Histórico/auditoria de exclusões.
- Edição inline (apenas exclusão, conforme solicitado).

### Arquivos
- Editado: `src/components/PrayingNowMural.tsx` (botão de lixeira para admin em cada mensagem).