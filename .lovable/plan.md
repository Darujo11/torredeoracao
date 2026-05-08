# Cores por categoria no mural

Hoje todas as tags de categoria nos cards do mural usam a mesma cor dourada (`text-secondary`). Vou dar uma cor própria para cada categoria, virando uma badge colorida em vez de só texto.

## Mapeamento

- **Testemunho** → verde (sucesso)
- **Reflexão** → roxo
- **Aviso** → vermelho/destaque
- **Versículo** → dourado (mantém)
- **Gratidão** → rosa
- **Outro** → cinza neutro

Cada uma com fundo translúcido + texto na cor principal + borda fina, no estilo do design atual (tema escuro/glass).

## Onde muda

- `src/pages/Comunidade.tsx` — adicionar um helper `categoryStyles(cat)` retornando as classes Tailwind, e trocar o `<span className="text-xs uppercase tracking-wider text-secondary">{post.category}</span>` por uma badge usando essas classes.
- Os filtros no topo continuam como estão (chip dourado quando ativo).

## Fora de escopo

- Mexer nos pedidos de oração (`/pedidos`) — só comunidade.
- Trocar o esquema de cores global do tema.
