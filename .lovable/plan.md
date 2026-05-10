## Problema

Em `/biblia`, ao clicar em um livro (ou capítulo), a página mantém a posição de rolagem anterior — então o usuário às vezes vê o rodapé em vez do conteúdo novo (lista de capítulos / texto do capítulo).

## Causa

`src/pages/Biblia.tsx` troca a view via `setParams({ livro, cap })` sem alterar a rota, então o React Router não dispara navegação e nada reseta o `scrollY`. O `ScrollToTop` global (se existir) também só reage a mudança de `pathname`, não de `searchParams`.

## Solução (somente frontend)

Em `src/pages/Biblia.tsx`, adicionar um `useEffect` que faz `window.scrollTo({ top: 0, left: 0 })` sempre que mudar `livro` ou `cap` (os dois valores derivados de `searchParams`). Isso garante:

- Clicar num livro → topo da grade de capítulos
- Clicar num capítulo → topo do leitor
- Voltar para "Todos os livros" → topo da lista

```ts
useEffect(() => {
  window.scrollTo({ top: 0, left: 0 });
}, [livro, capNum]);
```

Nenhuma outra mudança de comportamento, estilo ou lógica.

## Arquivos alterados

- `src/pages/Biblia.tsx` — adicionar o `useEffect` de scroll-to-top.
