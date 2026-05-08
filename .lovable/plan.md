# Vídeo de fundo na Torre 24h

O vídeo enviado (5s, 4K, 11 MB, com áudio) vira o **fundo cinematográfico do hero** da página `/torre`, em loop infinito, sem som. Otimizado para carregar leve em qualquer dispositivo.

## Como vai aparecer

- Topo da página `/torre` ganha um bloco hero "full-bleed" (largura total, ~70vh) com o vídeo rodando em loop atrás do título.
- Sobre o vídeo: gradiente escuro de baixo + leve vinheta nas bordas, garantindo legibilidade do texto dourado.
- O título "A Torre de Oração", o subtítulo e a tag "Vigília 24 horas" ficam por cima, centralizados verticalmente.
- Transição suave do hero para o restante da página (gradiente do `background` cobre os últimos 20%).
- Em telas pequenas: altura reduz para ~50vh; em mobile o vídeo ainda toca (com `playsinline muted autoplay loop`).
- Respeita `prefers-reduced-motion`: se o usuário tiver isso ligado, mostra um poster estático em vez do vídeo.

## Otimização do vídeo

O original é 4K com áudio (~11 MB, ~17 Mbps). Vou gerar duas versões web-otimizadas, sem áudio, em 1280×720 / 24fps:

- `public/torre-hero.mp4` — H.264 CRF 28, faststart, ~600 KB–1 MB. Compatível com todos os navegadores.
- `public/torre-hero.webm` — VP9 CRF 35, ~400–700 KB. Servido como fonte primária para Chrome/Firefox/Edge.
- `public/torre-hero-poster.jpg` — primeiro frame em JPG, exibido enquanto o vídeo carrega e como fallback em `prefers-reduced-motion`.

A tag `<video>` carrega o WebM primeiro e cai para MP4 automaticamente, com `preload="metadata"` para não baixar tudo de cara.

## Onde muda

- `src/pages/Torre.tsx` — novo componente local `<TorreHero />` no topo, substitui o bloco atual de título centralizado. O resto da página (grade, estado, legenda, dialog) fica intocado.
- `public/torre-hero.mp4`, `torre-hero.webm`, `torre-hero-poster.jpg` — assets gerados via ffmpeg no sandbox.

## Fora de escopo

- Colocar o mesmo vídeo em outras páginas.
- Adicionar controles de play/pause manuais.
- Trocar o áudio do vídeo (será removido).
