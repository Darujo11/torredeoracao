## Trocar favicon pela chama dourada

### Passos
1. Gerar imagem da chama dourada (estilo coerente com a marca: chama dourada vibrante, fundo transparente, formato quadrado, alta legibilidade em 32×32) e salvar em `public/favicon.png`.
2. Deletar `public/favicon.ico` (browsers buscam `/favicon.ico` por padrão e ele sobrescreveria o novo).
3. Atualizar `index.html` linha 27: `<link rel="icon" type="image/png" href="/favicon.png">`.

Ícones do PWA (`/icons/icon-192.png`, `icon-512.png`, maskable, apple-touch-icon) ficam como estão — me avise se quiser que eu também regenere todos com a chama dourada.
