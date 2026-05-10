## Corrigir nota da Bíblia

### Problema

Em `src/components/bible/HighlightToolbar.tsx`, o contêiner raiz do toolbar tem:

```tsx
<div role="dialog" ... onMouseDown={(e) => e.preventDefault()}>
```

Esse `preventDefault` no `mousedown` do contêiner inteiro existe para preservar a seleção de texto enquanto o usuário escolhe a cor. Mas como ele é aplicado no **dialog inteiro**, também impede o `<Textarea>` de receber foco — por isso a digitação na nota não funciona. Ao clicar "Salvar", `note.trim()` é vazio e vira `null`, ou seja, nenhuma nota é salva.

### Correção (1 arquivo, mudança mínima)

`src/components/bible/HighlightToolbar.tsx`:

1. Remover o `onMouseDown` do `<div role="dialog">` raiz.
2. Aplicar `onMouseDown={(e) => e.preventDefault()}` **apenas nos botões de cor** (`<button>` das bolinhas) e no botão "📝 Nota" — esses são os controles que precisam preservar a seleção do texto antes de salvar.
3. O `<Textarea>` e os botões "Salvar/Cancelar/Remover" ficam livres para receber foco e funcionar normalmente. Quando o modo de nota está ativo, a seleção original do navegador já não é necessária (o `pendingRange` foi capturado no estado do componente pai no momento da seleção).

### Validação

- Selecionar trecho → escolher cor: continua funcionando (seleção preservada via `preventDefault` nos botões de cor).
- Selecionar trecho → "📝 Nota" → digitar → Salvar: nota é persistida com o texto digitado.
- Editar destaque existente clicando no `<mark>`: abrir nota, editar texto, salvar.
- Indicador 📝 ao lado do versículo aparece e a aba "Notas" do perfil lista o conteúdo.

Sem mudanças em banco, hook `use-highlights`, `HighlightedVerse`, ou em `Biblia.tsx`.
