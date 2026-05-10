## Objetivo

Mover o aviso do admin para **dentro da página `/torre`**, posicionado **logo abaixo do hero e acima do card "PrayingNowMural"**, em vez de ser uma faixa global no topo do app. Isso resolve o problema do banner não estar aparecendo (a faixa fixa estava sendo encoberta/ignorada visualmente) e dá ao aviso um destaque inline mais visível para todos os usuários.

## Mudanças

### 1) `src/App.tsx`
Remover o uso de `<AdminAnnouncementBanner />` que renderiza globalmente acima de todas as rotas. O componente continua existindo e será reutilizado dentro de `/torre`.

### 2) `src/components/AdminAnnouncementBanner.tsx`
Refatorar o estilo para funcionar como **card inline** (não mais sticky):
- Remover `sticky top-0 z-50 border-b`.
- Aplicar visual de card destacado: borda arredondada, gradiente suave do `secondary`, ícone `Megaphone` animado, sombra leve.
- Manter funcionalidade existente: leitura do último aviso ativo, realtime, botão de fechar persistido em `localStorage` por id.
- Aceitar prop opcional `className` para integração com layouts.

### 3) `src/pages/Torre.tsx`
- Importar `AdminAnnouncementBanner`.
- Renderizar `<AdminAnnouncementBanner className="mb-4" />` **logo no topo** do bloco `<div className="container ...">` (linha ~291), **antes** de `<PrayingNowMural />`.
- Resultado: hero → aviso do admin → mural → versículo → callout → grade.

## Observações importantes

- O componente já consulta `admin_announcements` com `.eq("active", true)`. Se mesmo após esta mudança o aviso não aparecer, é sinal de que o SQL de grants/policies ainda não foi executado no Lovable Cloud. O passo de SQL enviado anteriormente continua válido como pré-requisito.
- O aviso ficará apenas em `/torre`. Se quiser que apareça também em outras páginas (Pedidos, Comunidade, etc.) inline, posso adicionar nessas páginas em uma próxima iteração.

## Resultado esperado

Ao abrir `/torre`, qualquer visitante (logado ou não) verá, entre o hero e o card "PrayingNowMural", o aviso publicado pelo admin com botão de fechar, atualizado em tempo real.
