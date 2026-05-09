## Objetivo
Criar um rodapé global com informações da igreja Vida Nova Guarus, endereço, horários e links para redes sociais.

## Novo componente: `src/components/Footer.tsx`
Rodapé responsivo, alinhado ao design system (tokens semânticos, sem cores hardcoded), em três blocos:

1. **Identidade** — logo (`@/assets/logo-vida-nova.png`, ~h-12) + nome "Vida Nova Guarus" em `font-serif text-gold`, e parágrafo curto:
   > "Comunidade evangélica em Campos dos Goytacazes-RJ. Cultos focados em Palavra, comunhão e adoração."

2. **Endereço & Cultos**
   - Ícone `MapPin` + "Av. Carlos Alberto Chebabe, 566 — Guarus, Campos dos Goytacazes-RJ"
   - Ícone `Calendar` + "Cultos aos domingos e quartas-feiras"
   - Ícone `User` + "Pr. Eliab Corrêa"
   - O endereço vira link para Google Maps (`https://www.google.com/maps/search/?api=1&query=...`).

3. **Redes sociais** — título "Siga-nos" + dois botões circulares (`size-10 rounded-full border border-border/50 hover:bg-secondary/10 hover:text-secondary transition`):
   - Instagram → `https://www.instagram.com/vng_guarus/` (ícone `Instagram` do lucide-react)
   - Facebook → `https://www.facebook.com/guarus.vng.9/` (ícone `Facebook`)
   - Ambos com `target="_blank" rel="noopener noreferrer"` e `aria-label`.

**Barra inferior**: separador + linha pequena com `© {ano} Vida Nova Guarus — Torre de Oração 24h`, em `text-xs text-muted-foreground`.

**Layout**: `<footer class="mt-16 border-t border-border/40 bg-background/60">` com `container py-10 grid gap-8 md:grid-cols-3`. Em mobile vira coluna única, centralizado. Padding inferior extra (`pb-24 md:pb-10`) para não ficar atrás do `MobileTabBar`.

## Integração: `src/App.tsx`
Importar `Footer` e renderizar uma única vez ao final do layout, depois das rotas e antes do `MobileTabBar`, para aparecer em todas as páginas. (Confirmar a estrutura do App ao implementar — caso o `Header`/`MobileTabBar` estejam em wrapper, colocar o `Footer` no mesmo wrapper.)

## SEO
- Tag `<address>` semântica em volta do bloco de endereço.
- `aria-label="Rodapé"` no `<footer>`.

## Fora de escopo
- Formulário de contato/newsletter.
- Mapa embutido (apenas link).
- Links para Pedidos/Comunidade no rodapé (já existem no menu).
