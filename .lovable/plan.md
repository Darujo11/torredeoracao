## Botão "Bíblia completa" em destaque acima do mural (mobile)

A página `/torre` ainda não tem acesso direto à Bíblia (rota `/biblia` já existe). Vamos adicionar um CTA destacado **somente no mobile**, logo **acima do `PrayingNowMural`**.

### Mudança em `src/pages/Torre.tsx` (antes da linha 304, `<PrayingNowMural />`)

Inserir um link visível só em telas pequenas (`md:hidden`), com visual chamativo e coerente com o tema (gradiente âmbar/dourado, borda sutil, ícone de livro à esquerda, seta à direita), largura total e sombra suave:

```tsx
<Link
  to="/biblia"
  className="md:hidden mb-4 flex items-center justify-between gap-3 rounded-xl
             bg-gradient-to-r from-amber-500/15 via-amber-400/10 to-transparent
             border border-amber-500/30 px-4 py-3 shadow-sm
             active:scale-[0.99] transition"
>
  <span className="flex items-center gap-3">
    <BookOpen className="w-5 h-5 text-amber-500" />
    <span className="font-semibold">Bíblia completa</span>
  </span>
  <ChevronRight className="w-5 h-5 text-muted-foreground" />
</Link>
```

- Imports a garantir em `Torre.tsx`: `BookOpen`, `ChevronRight` (lucide-react) e `Link` (react-router-dom).
- Desktop fica inalterado — acesso continua pela navegação principal.
