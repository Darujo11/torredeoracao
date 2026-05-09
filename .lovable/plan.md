## Objetivo
Destacar a logo no header sem alterar a cor do menu, adicionando um badge claro (creme/branco) atrás da imagem.

## Mudança em `src/components/Header.tsx`
Envolver o `<img>` da logo num wrapper circular claro:

```tsx
<span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[hsl(40_30%_96%)] ring-1 ring-secondary/40 shadow-[0_0_12px_hsl(var(--secondary)/0.35)]">
  <img
    src={logo}
    alt="Vida Nova Guarus"
    loading="eager"
    decoding="async"
    className="h-9 w-9 object-contain"
  />
</span>
```

- `bg-[hsl(40_30%_96%)]` usa o mesmo creme do `--foreground` (combina com a paleta).
- `ring-secondary/40` + `shadow` dourados mantêm coerência com o tema.
- Tamanhos: badge `h-11 w-11`, imagem `h-9 w-9` para deixar respiro interno.
- Remover o `drop-shadow` aplicado direto na `<img>` (substituído pelo shadow do badge).

## Fora de escopo
- Mudar a cor de fundo do header.
- Aplicar o badge no Footer (lá o fundo já é mais escuro mas a logo aparece bem; pode ser feito depois se o usuário pedir).
