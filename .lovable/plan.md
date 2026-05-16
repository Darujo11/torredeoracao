## Aviso no topo da Torre

Hoje `AdminAnnouncementBanner` aparece em `src/pages/Torre.tsx` linha 296, **depois** do `<TorreHero />` (banner gigante de capa), então ele fica "escondido" abaixo do hero.

**Mudança em `src/pages/Torre.tsx`:**
- Mover `<AdminAnnouncementBanner />` para **logo abaixo do `<Header />` e acima do `<TorreHero />`**, dentro de um wrapper `container px-3 sm:px-6 pt-3` para respeitar o respiro lateral.
- Remover a instância atual (linha 296).

Resultado: assim que o usuário abre `/torre`, o aviso ativo do admin é a primeira coisa visível após o header, acima do hero.

Sem outras mudanças.