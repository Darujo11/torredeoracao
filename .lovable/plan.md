## Problema

Ao clicar em "Pedidos" ou "Comunidade" (ou qualquer outra rota), a página abre com a rolagem na posição anterior — então o usuário vê o rodapé/meio em vez do topo do conteúdo novo.

## Causa

O projeto não tem nenhum componente global que reseta o `scrollY` quando o `pathname` muda. O React Router preserva a posição de scroll por padrão.

## Solução (somente frontend)

1. Criar `src/components/ScrollToTop.tsx` que escuta mudanças de `pathname` e chama `window.scrollTo({ top: 0, left: 0 })`.

```tsx
import { useEffect } from "react";
import { useLocation } from "react-router-dom";

export const ScrollToTop = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0 });
  }, [pathname]);
  return null;
};
```

2. Montar `<ScrollToTop />` dentro do `<BrowserRouter>` em `src/App.tsx`, antes das `<Routes>`.

Isso resolve para todas as páginas (Pedidos, Comunidade, Torre, Perfil, etc.) sem mexer em cada uma. O fix existente da Bíblia (que reage a mudança de `searchParams`) continua intacto.

## Arquivos alterados

- `src/components/ScrollToTop.tsx` — novo
- `src/App.tsx` — montar o componente dentro do `BrowserRouter`
