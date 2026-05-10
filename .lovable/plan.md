## Mudança no Mural ao Vivo

Hoje o bloco de conversas só aparece quando o usuário clica em "Conversas das últimas 24h (N)" — tudo (lista e campo de escrita) fica escondido atrás desse toggle.

### O que vai mudar

Deixar **sempre visível**, logo abaixo do mural:

1. As **3 mensagens mais recentes** (do total das últimas 24h), do mais novo para o mais antigo, com avatar, nome, tempo relativo e texto — mesmo card visual que já existe.
2. O **campo de escrita** (input + botão enviar) ou, para deslogados, a frase "Faça login para curtir e comentar."
3. Um link discreto **"Ver todas (N)"** que expande o histórico completo das 24h (mantém a experiência atual para quem quiser ler tudo).

### Detalhes de implementação

- Arquivo único: `src/components/PrayingNowMural.tsx`.
- Ordenar `comments` por `ts` desc e fatiar `slice(0, 3)` para o preview sempre visível.
- Remover o botão atual de toggle como **entrada principal**; transformá-lo em um link "Ver todas (N) · últimas 24h" exibido só quando `comments.length > 3`. Ao expandir, mostra a lista completa rolável (`max-h-60 overflow-y-auto`) como hoje.
- Ao enviar uma nova mensagem, ela já entra no preview automaticamente (a ordenação cuida disso); manter `setCommentsOpen(true)` apenas se o histórico estiver aberto.
- Quando não há mensagens, mostrar a frase "Seja o primeiro a compartilhar uma palavra." junto com o input.
- Sem mudanças em banco, realtime, presença, curtidas ou estilos globais.
