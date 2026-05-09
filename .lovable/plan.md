## Objetivo
A logo atual (`src/assets/logo-vida-nova.png`) tem um halo/fundo escuro ao redor da cruz e do texto. Remover esse fundo deixando apenas a cruz com o pano vermelho e o texto "VIDA NOVA GUARUS" sobre transparência real.

## Passos
1. Usar `imagegen--edit_image` na logo original (`/tmp/logo-raw.png`) com prompt para remover completamente o fundo escuro/halo, preservando a cruz, o pano vermelho/laranja e o texto verde, salvando em `/tmp/logo-clean.png` (1:1).
2. Otimizar com ImageMagick: `-trim`, redimensionar para 256x256, quantizar (~64 cores) e salvar em `src/assets/logo-vida-nova.png` (sobrescreve), mantendo PNG transparente e leve (<25 KB).
3. Verificar visualmente abrindo a imagem final e conferindo no preview que header e rodapé exibem a logo limpa, sem retângulo/halo.

## Fora de escopo
- Recriar/redesenhar a logo.
- Trocar cores ou tipografia da logo.
