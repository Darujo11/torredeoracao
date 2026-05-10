## Tema de leitura na Bíblia

Permitir trocar o fundo (e cor do texto) durante a leitura de um capítulo, com 4 opções e persistência.

### Opções de tema

- **Padrão** — segue o app (fundo escuro atual)
- **Sépia** — bege claro com texto marrom (papel envelhecido, clássico de leitura)
- **Claro** — branco quente com texto cinza-escuro
- **Noite** — preto profundo com texto cinza-claro (melhor para ler no escuro)

### UX

- Botão com ícone `Palette` (lucide) no header sticky do leitor (`ChapterReaderView`), ao lado das abas NVI/ACF/ARA.
- Abre um `DropdownMenu` com as 4 opções; a atual fica marcada.
- Aplica-se **só** à área de leitura (o `<section>` do leitor + header sticky), não à página inteira nem à lista de livros — assim o app mantém sua identidade.
- Preferência salva em `localStorage` (`bible:reader-theme`), recuperada na próxima visita.
- Respeita destaques coloridos da Bíblia (gold/blue/green/rose) — nas variantes claras eles ficam um pouco mais saturados via tokens já existentes.

### Implementação

**Novo arquivo `src/lib/bible/use-reader-theme.ts`**
- Hook leve `useReaderTheme()` retornando `{ theme, setTheme }`, com tipo `ReaderTheme = "default" | "sepia" | "light" | "night"`.
- Lê/grava em `localStorage` e dispara um `storage`-like event interno para múltiplas instâncias.

**Tokens em `src/index.css`**
- Adicionar 3 escopos de classe (default = sem classe):
  - `.reader-sepia { --reader-bg: 40 35% 92%; --reader-fg: 28 25% 18%; --reader-muted: 28 15% 38%; --reader-verse-num: 28 70% 40%; }`
  - `.reader-light { --reader-bg: 40 20% 98%; --reader-fg: 220 15% 15%; --reader-muted: 220 10% 40%; --reader-verse-num: 35 80% 45%; }`
  - `.reader-night { --reader-bg: 222 30% 6%; --reader-fg: 30 15% 88%; --reader-muted: 30 8% 60%; --reader-verse-num: 43 80% 60%; }`
- Quando nenhuma classe estiver presente, as variáveis caem em `transparent`/herança (ou seja, segue o tema do app).

**Edição em `src/pages/Biblia.tsx` (ChapterReaderView)**
- `const { theme, setTheme } = useReaderTheme();`
- Envolver o `<section>` com `className={cn("reader-scope", theme !== "default" && `reader-${theme}`)}`.
- No CSS adicionar:
  ```css
  .reader-scope[class*="reader-"] {
    background: hsl(var(--reader-bg));
    color: hsl(var(--reader-fg));
    border-radius: 12px;
    padding: 8px 16px 24px;
    transition: background-color .25s, color .25s;
  }
  .reader-scope[class*="reader-"] .text-foreground\/95,
  .reader-scope[class*="reader-"] .prose-bible { color: hsl(var(--reader-fg)); }
  .reader-scope[class*="reader-"] .text-secondary { color: hsl(var(--reader-verse-num)); }
  .reader-scope[class*="reader-"] .text-muted-foreground { color: hsl(var(--reader-muted)); }
  .reader-scope[class*="reader-"] .glass { background: hsl(var(--reader-bg) / 0.85); }
  ```
- Adicionar o `DropdownMenu` no header sticky com 4 itens (ícone + label + check da opção ativa).

### Validação

- Trocar entre as 4 opções aplica imediatamente o fundo e a cor do texto na área de leitura.
- Preferência persiste após F5.
- Header (top do site) e nav inferior continuam com o tema do app.
- Destaques coloridos (gold/blue/green/rose) e o `<mark>` continuam legíveis em cada tema.
- Trocar de capítulo ou versão mantém o tema escolhido.
