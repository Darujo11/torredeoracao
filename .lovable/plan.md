## Objetivo
Substituir a chama ao lado de "Torre 24h" no `Header` pela logo "Vida Nova Guarus" enviada, e centralizar o título no menu.

## Passos

1. **Otimizar e salvar a logo**
   - Copiar `user-uploads://hf_...png` para `/tmp/logo-raw.png`.
   - Usar `imagemagick` (via `nix run nixpkgs#imagemagick`) para:
     - Recortar transparência extra (`-trim`).
     - Redimensionar para 256x256 (suficiente para exibir ~40px com retina).
     - Salvar como PNG otimizado em `src/assets/logo-vida-nova.png` (esperado < 30 KB).
   - Manter fundo transparente (já é PNG transparente).

2. **Atualizar `src/components/Header.tsx`**
   - Importar a logo: `import logo from "@/assets/logo-vida-nova.png"`.
   - Remover o ícone `Flame` do `lucide-react` no import (continua usado em outras partes? não, só no link do logo — remover do import).
   - Reestruturar o layout do header para 3 colunas, com o título centralizado:
     ```
     [logo + Torre 24h]      [nav links]      [streak + avatar]
     ```
     Manter `justify-between` mas envolver o `<nav>` com `absolute left-1/2 -translate-x-1/2` para centralizar de fato em telas md+. Em mobile, o nav já está oculto, então o título fica naturalmente à esquerda com a logo.
   - Substituir `<Flame ... />` por `<img src={logo} alt="Vida Nova Guarus" className="h-9 w-9 object-contain shrink-0" />`.
   - Manter `loading="eager"` e `decoding="async"`.

3. **Verificação**
   - Rodar `ls -lh src/assets/logo-vida-nova.png` para confirmar tamanho final.
   - Conferir visualmente no preview (mobile 390px e desktop) que:
     - A logo aparece nítida ao lado do nome.
     - "Torre 24h" fica centralizado no desktop entre logo (esquerda) e avatar/streak (direita).
     - Nada quebra o layout em mobile.

## Fora de escopo
- Trocar a chama no rodapé/MobileTabBar ou o ícone do componente `StreakFlame` (esses continuam como chamas).
- Trocar o favicon ou metadados do site.
