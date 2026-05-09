## Objetivo
Substituir a logo atual (`src/assets/logo-vida-nova.png`) pela nova versão enviada (já com fundo removido).

## Passos
1. Copiar `user-uploads://hf_20260509_151454_e0133134-7c8a-4431-8bfc-91ab2cff149f-removebg-preview_1.png` para `/tmp/logo-new.png`.
2. Otimizar com ImageMagick: `-trim +repage`, redimensionar para 256x256, quantizar (~64 cores), `-strip` e compressão máxima → sobrescrever `src/assets/logo-vida-nova.png` (alvo <25 KB).
3. Como o caminho do asset não muda, `Header` e `Footer` passam a exibir automaticamente a nova logo. Sem mudança de código.

## Fora de escopo
- Alterar tamanho/posição da logo no Header/Footer.
- Trocar favicon.
