## Resumo

O upload de foto de perfil já está implementado em `src/pages/Perfil.tsx` (função `onUploadAvatar`). Ele envia para o bucket `avatars` do Supabase Storage e salva a URL pública em `profiles.avatar_url`. Hoje falha porque o bucket ainda não existe no seu Supabase. Não precisamos mudar código — basta criar o bucket e as policies.

## Passo a passo no Supabase

1. Abra **Supabase → SQL Editor → New query**.
2. Cole o SQL abaixo e clique em **Run**.
3. Volte ao app, vá em **/perfil**, clique no ícone de câmera no avatar e envie uma foto (até 4MB).

## SQL para colar no SQL Editor

```sql
-- 1) Cria o bucket público "avatars" (idempotente)
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do update set public = true;

-- 2) Limpa policies antigas (caso já existam com esses nomes)
drop policy if exists "Avatars são públicos para leitura" on storage.objects;
drop policy if exists "Usuário envia avatar na própria pasta" on storage.objects;
drop policy if exists "Usuário atualiza avatar na própria pasta" on storage.objects;
drop policy if exists "Usuário remove avatar na própria pasta" on storage.objects;

-- 3) Leitura pública (qualquer pessoa pode ver os avatares)
create policy "Avatars são públicos para leitura"
on storage.objects for select
using (bucket_id = 'avatars');

-- 4) Cada usuário só pode escrever dentro da pasta com o próprio user_id
--    (o código usa o caminho `${user.id}/avatar-<timestamp>.<ext>`)
create policy "Usuário envia avatar na própria pasta"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy "Usuário atualiza avatar na própria pasta"
on storage.objects for update
to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy "Usuário remove avatar na própria pasta"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
);
```

## Detalhes técnicos

- Bucket: `avatars`, **público** (necessário porque o código usa `getPublicUrl`).
- Estrutura de caminho: `{user_id}/avatar-{timestamp}.{ext}` — as policies validam que o primeiro segmento da pasta bate com `auth.uid()`, evitando que um usuário sobrescreva o avatar de outro.
- A coluna `profiles.avatar_url` já existe e o `Header` / `Perfil` já a consomem.
- Limite de 4MB é validado no client (`onUploadAvatar`).

## Verificação

- Em `/perfil`, clicar na câmera → escolher imagem → toast "Foto atualizada".
- Recarregar a página: avatar persiste no header e no perfil.
- Tentar upload deslogado: bloqueado pela RLS (esperado).

## Sem mudanças de código

Nenhum arquivo do projeto precisa ser editado nesta tarefa.