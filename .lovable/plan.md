## Trocar logo Lovable → logo do projeto + bump de versão

A logo do projeto já existe em `src/assets/logo-vida-nova.png` e é usada no `Header`. As únicas referências externas à Lovable são imagens de preview social (`og:image` / `twitter:image`) e textos no diálogo legacy de instalação.

### 1. Imagens sociais (Open Graph / Twitter) — `index.html`
- Copiar `src/assets/logo-vida-nova.png` para `public/og-image.png` (precisa estar em `public/` para ser servida em URL absoluta).
- Substituir as duas URLs `pub-...lovable.app...png` por `https://torredeoracao.lovable.app/og-image.png`.
- Trocar `<meta name="twitter:site" content="@Lovable" />` para remover a menção (ou deixar vazio/remover a tag).

### 2. Diálogo legacy `src/components/InstallInstructionsDialog.tsx`
- Trocar as duas menções `torredeoracao.lovable.app` por `torredeoracao.app` (ou simplesmente "Torre de Oração 24h"), removendo a marca Lovable do texto exibido ao usuário.

### 3. Bump de versão — `src/lib/app-version.ts`
- `1.0.0` → `1.1.0` (refletido automaticamente em `Footer` e `Perfil`).

### Itens deixados intencionalmente
- `lovable-tagger` em `vite.config.ts` / `package.json`: ferramenta interna de build do Lovable, não aparece para o usuário final — mantida.
- `package-lock.json`, `tsconfig.node.tsbuildinfo`: arquivos gerados.
- Migrações SQL pendentes: comentários internos.

### Resultado
Pré-visualização ao compartilhar o link passa a mostrar a logo Vida Nova; nenhuma menção visível à Lovable nos textos do app; versão exibida no rodapé/perfil sobe para `v1.1.0`.
