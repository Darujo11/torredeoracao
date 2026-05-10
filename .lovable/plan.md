## Remover barra de categorias da página Pedidos

A barra horizontal com chips de categorias (Todos / Saúde / Família / Trabalho / Espiritual / Gratidão / Outro) será removida do topo da página `/pedidos`. A escolha de categoria continuará acontecendo apenas dentro do diálogo **"Novo pedido"** (já implementada via `<Select>`).

### Mudanças em `src/pages/Pedidos.tsx`

- Remover o `<div>` de chips de filtro (loop sobre `CATS`).
- Remover a constante `CATS` e o estado `filter` (`useState<(typeof CATS)[number]>("Todos")`).
- Remover o cálculo `const list = filter === "Todos" ? requests : requests.filter(...)` e passar `requests` direto para o render.
- Reposicionar o botão **"+ Novo pedido"** (desktop) para o canto superior direito do conteúdo, alinhado ao título — como a barra de chips deixou de existir, o botão fica sozinho em uma linha à direita (`flex justify-end mb-5`).
- O FAB do mobile permanece como está.

### Fora do escopo

- Não mexer no diálogo de criação de pedido.
- Não mexer no `PedidoCard` nem na camada de dados.
- Não remover o campo `category` do tipo `PrayerRequest` — continua sendo exibido como chip dentro de cada card.
