## Objetivo

Substituir o rótulo fixo **"Aviso da liderança"** no banner por um **título personalizado definido pelo admin** ao publicar o aviso. Caso o admin não preencha, o banner exibe um padrão amigável (ex.: "Aviso").

## Mudanças

### 1) Banco — adicionar coluna `title`
Migração no Lovable Cloud:
```sql
alter table public.admin_announcements
  add column if not exists title text;
```
- Opcional, até 80 caracteres (validado no client).
- Não é obrigatório para registros antigos.

### 2) `src/components/admin/AnnouncementManager.tsx`
- Adicionar campo `<Input>` "Título do aviso (opcional)" acima do `Textarea` da mensagem, com `maxLength={80}`.
- Estender o tipo `Announcement` com `title?: string | null`.
- Incluir `title` no `select`, no `insert` e no `update` (modo edição também ganha campo de título).
- Mostrar o título acima da mensagem na lista de avisos do painel.

### 3) `src/components/AdminAnnouncementBanner.tsx`
- Buscar `title` junto com `message`.
- Renderizar o `title` no lugar de "Aviso da liderança".
- Fallback quando `title` for vazio/nulo: usar **"Aviso"** (curto e neutro).
- Manter o restante do visual idêntico.

## Resultado esperado

No painel `/admin`, o admin escreve um título curto (ex.: "Vigília de sexta", "Pedido urgente", "Liderança"). Esse título aparece como rótulo destacado em maiúsculas no card do aviso em `/torre`. Se nenhum título for fornecido, o banner mostra apenas "Aviso".
