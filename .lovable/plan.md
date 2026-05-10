## Mudança

Adicionar a seção **"Meus favoritos"** também no `/dashboard` (Meu Painel), reutilizando o mesmo componente já usado em `/perfil`.

## Refator

- Extrair o `FavoritesSection` que hoje vive dentro de `src/pages/Perfil.tsx` para um componente próprio: `src/components/bible/FavoritesSection.tsx`.
- Importar e renderizar em:
  - `src/pages/Perfil.tsx` (onde já está hoje, sem mudança visual).
  - `src/pages/Dashboard.tsx`, inserido como um novo card `glass` logo **abaixo** do bloco "Nenhum turno reservado / sequência de oração" e **acima** dos próximos cards (linha ~290), para ficar visível sem rolar muito.

## Comportamento

- O hook `useFavorites` já tem cache em memória compartilhado entre componentes; abrir o Dashboard usa o mesmo cache do Perfil/Bíblia (sem fetch duplicado).
- Estado vazio mantém a mesma mensagem ("Toque na ⭐ ao ler a Bíblia").
- Botões "Abrir" (deep-link) e "Remover" funcionam igual.

Sem mudança de banco. Apenas refator + import no Dashboard.
